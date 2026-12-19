import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/PrimaryButton";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { deleteVideo, listVideos } from "@/lib/api.gen";
import { chooseVideoFile, type CloudVideo, saveToCloud, TooLargeError } from "@/lib/cloud";
import { timecode } from "@/lib/editor";
import { fileSize } from "@/lib/files";
import { originLabel } from "@/lib/library";
import { isBackendAvailable } from "@/lib/lovable-api";
import { getAccessToken, signIn, signOut, signUp, useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

const origins: Record<string, string> = { ...originLabel, device: "From this phone" };

export default function CloudScreen() {
  const { session, loading } = useSession();
  if (!isBackendAvailable()) {
    return (
      <View className="flex-1 justify-center bg-background px-margin">
        <Text className="text-center text-[17px] text-muted-foreground">The cloud isn't reachable in this preview.</Text>
      </View>
    );
  }
  if (loading) return <View className="flex-1 bg-background" />;
  return session ? <Library email={session.user.email ?? ""} /> : <SignIn />;
}

function SignIn() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const ready = /^\S+@\S+\.\S+$/.test(email.trim()) && password.length >= 6;

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      if (mode === "in") {
        await signIn(email.trim(), password);
      } else {
        await signUp(email.trim(), password);
        if (!(await getAccessToken())) {
          setNotice("Check your email and open the link we sent to confirm your account. Then sign in here.");
          setMode("in");
        }
      }
    } catch {
      setProblem(
        mode === "in"
          ? "That email and password don't match an account, or the email isn't confirmed yet."
          : "We couldn't create the account. The email may already be in use, or the password is too easy to guess.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingHorizontal: space.margin,
          paddingTop: space.inset,
          paddingBottom: insets.bottom + space.group,
          gap: space.inset,
          width: "100%",
          maxWidth: 600,
          alignSelf: "center",
        }}
      >
        <View className="gap-stack">
          <Text accessibilityRole="header" className="text-[28px] font-extrabold tracking-tight text-foreground">
            {mode === "in" ? "Sign in to your cloud" : "Create your account"}
          </Text>
          <Text className="text-[15px] text-muted-foreground">
            Videos you save here are private to you and follow you to any phone you sign in on.
          </Text>
        </View>
        <Input
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Email"
        />
        <Input
          value={password}
          onChangeText={setPassword}
          placeholder="Password, at least 6 characters"
          secureTextEntry
          textContentType={mode === "in" ? "password" : "newPassword"}
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          returnKeyType="go"
          onSubmitEditing={submit}
          accessibilityLabel="Password"
        />
        {problem ? <Text className="text-[15px] text-destructive">{problem}</Text> : null}
        {notice ? <Text className="text-[15px] text-foreground">{notice}</Text> : null}
        <PrimaryButton
          label={busy ? "One moment…" : mode === "in" ? "Sign in" : "Create account"}
          onPress={submit}
          disabled={!ready || busy}
        />
        <Pressable
          accessibilityRole="button"
          className="min-h-[44px] items-center justify-center active:opacity-60"
          onPress={() => {
            setMode(mode === "in" ? "up" : "in");
            setProblem(null);
          }}
        >
          <Text className="text-[15px] text-foreground">
            {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Library({ email }: { email: string }) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const toast = useToast();
  const [videos, setVideos] = useState<CloudVideo[] | null>(null);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const page = await listVideos();
      setVideos(page.videos);
      setMore(page.more);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const loadMore = async () => {
    const last = videos?.[videos.length - 1];
    if (!more || !last) return;
    setMore(false);
    try {
      const page = await listVideos({ before: last.createdAt });
      setVideos((all) => [...(all ?? []), ...page.videos]);
      setMore(page.more);
    } catch {
      setMore(true);
    }
  };

  const add = async () => {
    if (saving) return;
    const file = await chooseVideoFile();
    if (!file) return;
    setSaving(true);
    try {
      const video = await saveToCloud(file);
      setVideos((all) => [video, ...(all ?? [])]);
      toast.show({ message: "Video saved to your cloud", symbol: "checkmark" });
    } catch (error) {
      toast.show({
        message: error instanceof TooLargeError ? "That video is over 500 MB" : "Couldn't save the video. Try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const remove = (video: CloudVideo) => {
    const run = async () => {
      const before = videos;
      setVideos((all) => (all ?? []).filter((v) => v.id !== video.id));
      try {
        await deleteVideo({ id: video.id });
      } catch {
        setVideos(before);
        toast.show({ message: "Couldn't remove the video. Try again." });
      }
    };
    if (Platform.OS === "web") {
      void run();
      return;
    }
    Alert.alert("Remove this video?", "It will be deleted from your cloud for good.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void run() },
    ]);
  };

  const footer = (
    <View className="gap-stack pt-group">
      {more ? (
        <Pressable accessibilityRole="button" className="min-h-[44px] justify-center active:opacity-60" onPress={loadMore}>
          <Text className="text-[15px] text-foreground">Show more</Text>
        </Pressable>
      ) : null}
      <Text className="text-[13px] text-muted-foreground">
        Signed in as {email}. Clips found on YouTube and TikTok will be saved here too once fetching them is connected.
      </Text>
      <Pressable
        accessibilityRole="button"
        className="min-h-[44px] justify-center active:opacity-60"
        onPress={() => void signOut()}
      >
        <Text className="text-[15px] text-destructive">Sign out</Text>
      </Pressable>
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={videos ?? []}
        keyExtractor={(v) => v.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 600,
          alignSelf: "center",
          flexGrow: 1,
          paddingHorizontal: space.margin,
          paddingTop: space.stack,
          paddingBottom: insets.bottom + 54 + space.inset + space.group,
        }}
        ListEmptyComponent={
          failed ? (
            <View className="gap-item pt-group">
              <Text className="text-[17px] text-foreground">Your cloud videos couldn't be loaded.</Text>
              <Pressable accessibilityRole="button" className="min-h-[44px] justify-center active:opacity-60" onPress={load}>
                <Text className="text-[17px] font-semibold text-primary">Retry</Text>
              </Pressable>
            </View>
          ) : videos === null ? (
            <View className="gap-inset pt-stack" accessibilityLabel="Loading your videos">
              {[0, 1, 2].map((i) => (
                <View key={i} className="h-[52px] rounded-control bg-muted" />
              ))}
            </View>
          ) : (
            <Text className="pt-group text-[17px] text-muted-foreground">
              No videos in your cloud yet. Save one from this phone and it will be listed here.
            </Text>
          )
        }
        ListFooterComponent={videos === null ? undefined : footer}
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-item border-b-hairline border-border py-item">
            <View className="flex-1">
              <Text className="text-[17px] font-semibold text-foreground">{item.title}</Text>
              <Text className="text-[13px] text-muted-foreground">
                {[
                  origins[item.origin] ?? "Other",
                  fileSize(item.sizeBytes),
                  item.durationSeconds > 0 ? timecode(item.durationSeconds) : null,
                  new Date(item.createdAt).toLocaleDateString(),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item.title}`}
              className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
              onPress={() => remove(item)}
            >
              <SymbolView {...symbolProps("trash")} size={20} tintColor={c.mutedForeground} />
            </Pressable>
          </View>
        )}
      />
      <View
        className="bg-background px-margin"
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom + space.inset, paddingTop: space.stack }}
      >
        <PrimaryButton
          label={saving ? "Saving…" : "Save a video from this phone"}
          icon="icloud.and.arrow.up"
          onPress={add}
          disabled={saving}
          className="w-full max-w-[600px] self-center"
        />
      </View>
    </View>
  );
}
