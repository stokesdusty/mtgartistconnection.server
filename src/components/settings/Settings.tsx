import {
  Box,
  TextField,
  Button,
  Switch,
  FormControlLabel,
} from "@mui/material";
import { ReactNode, useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import { RootState } from "../../store/store";
import { login } from "../../store/auth-slice";
import { useMutation, useQuery } from "@apollo/client";
import { UPDATE_PASSWORD, UPDATE_EMAIL_PREFERENCES, UPDATE_DISCORD_NAME, SET_USERNAME, SET_SHARE_NAME_WHEN_GOING } from "../graphql/mutations";
import { formatChangeDate, normalizeUsername, usernameError } from "../../utils/usernames";
import { GET_CURRENT_USER } from "../graphql/queries";
import { settingsStyles as styles } from "../../styles/settings-styles";
import MonoLabel from "../shared/MonoLabel";
import { SettingsSkeleton } from "../shared/Skeletons";
import MySigningReports from "./MySigningReports";
import { discordNameError } from "../../utils/groupOrders";
import { apiErrorMessage } from "../../utils/apiErrors";

const PREFERENCE_LABELS = {
  siteUpdates: "Receive site update emails",
  artistUpdates: "Receive artist update emails",
  allArtistUpdates: "Get updates for every artist, not just ones you follow",
  localSigningEvents: "Receive local signing event notifications",
  newArtistNotifications: "Receive new artist notifications",
  collectionActivity: "Likes and comments on your public collection",
} as const;

const Settings = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const dispatch = useDispatch();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const [emailPreferences, setEmailPreferences] = useState({
    siteUpdates: false,
    artistUpdates: false,
    allArtistUpdates: false,
    localSigningEvents: false,
    newArtistNotifications: false,
    collectionActivity: false,
  });
  const [preferencesSuccess, setPreferencesSuccess] = useState("");
  const [preferencesError, setPreferencesError] = useState("");

  // network-only: the persisted Apollo cache can hold stale preferences, and saving
  // stale values would overwrite the user's real settings on the backend
  const { data: userData, loading: userLoading, refetch } = useQuery(GET_CURRENT_USER, {
    skip: !isLoggedIn,
    fetchPolicy: "network-only",
  });

  const [updatePassword] = useMutation(UPDATE_PASSWORD);
  const [updateEmailPreferences] = useMutation(UPDATE_EMAIL_PREFERENCES);

  // Load user's email preferences when data is fetched
  useEffect(() => {
    if (userData?.me?.emailPreferences) {
      setEmailPreferences({
        siteUpdates: userData.me.emailPreferences.siteUpdates || false,
        artistUpdates: userData.me.emailPreferences.artistUpdates || false,
        allArtistUpdates: userData.me.emailPreferences.allArtistUpdates || false,
        localSigningEvents: userData.me.emailPreferences.localSigningEvents || false,
        newArtistNotifications: userData.me.emailPreferences.newArtistNotifications || false,
        collectionActivity: userData.me.emailPreferences.collectionActivity || false,
      });
    }
  }, [userData]);

  if (!isLoggedIn) {
    return <Navigate to="/auth?redirect=%2Fsettings" replace />;
  }

  if (userLoading) {
    return <SettingsSkeleton />;
  }

  const handlePasswordUpdate = async () => {
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("All password fields are required");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long");
      return;
    }

    try {
      const { data } = await updatePassword({
        variables: {
          currentPassword,
          newPassword,
        },
      });

      if (data?.updatePassword?.success) {
        // The server revokes all other sessions on password change and
        // returns fresh tokens for this one
        const { token, refreshToken } = data.updatePassword;
        if (token && refreshToken && user) {
          dispatch(login({ token, refreshToken, user }));
        }
        setPasswordSuccess("Password updated successfully");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setPasswordError(data?.updatePassword?.message || "Failed to update password");
      }
    } catch (error: any) {
      setPasswordError(error.message || "An error occurred while updating password");
    }
  };

  const handlePreferencesUpdate = async () => {
    setPreferencesSuccess("");
    setPreferencesError("");

    try {
      const { data } = await updateEmailPreferences({
        variables: {
          siteUpdates: emailPreferences.siteUpdates,
          artistUpdates: emailPreferences.artistUpdates,
          allArtistUpdates: emailPreferences.allArtistUpdates,
          localSigningEvents: emailPreferences.localSigningEvents,
          newArtistNotifications: emailPreferences.newArtistNotifications,
          collectionActivity: emailPreferences.collectionActivity,
        },
      });

      if (data?.updateEmailPreferences?.success) {
        setPreferencesSuccess("Email preferences updated successfully");
        // Refetch user data to ensure UI is in sync with backend
        await refetch();
      } else {
        setPreferencesError(data?.updateEmailPreferences?.message || "Failed to update email preferences");
      }
    } catch (error: any) {
      setPreferencesError(error.message || "An error occurred while updating email preferences");
    }
  };

  const handlePreferenceChange = (preference: keyof typeof emailPreferences) => {
    setEmailPreferences((prev) => ({
      ...prev,
      [preference]: !prev[preference],
    }));
  };

  return (
    <Box sx={styles.page}>
      <Box sx={styles.inner}>
        <MonoLabel tone="accent" size={12} tracking="wide" sx={styles.eyebrow}>
          Account
        </MonoLabel>
        <Box component="h1" sx={styles.title}>
          Settings
        </Box>

        <Box sx={styles.sections}>
          {/* ── Account information ─────────────────────────────────────── */}
          <Box component="section" aria-labelledby="settings-account" sx={styles.panel}>
            <Box component="h2" id="settings-account" sx={styles.sectionTitle}>
              Account information
            </Box>
            <Box component="dl" sx={styles.infoList}>
              <Box sx={styles.infoRow}>
                <MonoLabel component="dt" tracking="tight">Email</MonoLabel>
                <Box component="dd" sx={styles.infoValue}>{user?.email}</Box>
              </Box>
            </Box>
          </Box>

          <UsernamePanel
            initial={userData?.me?.username ?? ""}
            changeableAt={userData?.me?.usernameChangeableAt ?? null}
          />

          <GoingListPanel
            initial={userData?.me?.shareNameWhenGoing !== false}
            hasUsername={!!userData?.me?.username}
          />

          <DiscordNamePanel initial={userData?.me?.discordName ?? ""} />

          {/* ── Email preferences ───────────────────────────────────────── */}
          <Box component="section" aria-labelledby="settings-email" sx={styles.panel}>
            <Box component="h2" id="settings-email" sx={styles.sectionTitle}>
              Email preferences
            </Box>
            <Box component="p" sx={styles.sectionIntro}>
              Choose which emails you get from MtG Artist Connection. Updates come together in one email each morning
              (8 AM Pacific), and only on days with something new. Every email has a link to unsubscribe.
            </Box>

            <Message error={preferencesError} success={preferencesSuccess} />

            <Box sx={styles.prefList}>
              {(Object.keys(PREFERENCE_LABELS) as (keyof typeof PREFERENCE_LABELS)[]).map((key) => (
                <FormControlLabel
                  key={key}
                  labelPlacement="start"
                  control={
                    <Switch
                      checked={emailPreferences[key]}
                      onChange={() => handlePreferenceChange(key)}
                      sx={styles.switch}
                    />
                  }
                  label={PREFERENCE_LABELS[key]}
                  sx={styles.prefRow}
                />
              ))}
            </Box>

            <Button sx={styles.button} onClick={handlePreferencesUpdate}>
              Save Preferences
            </Button>
          </Box>

          <MySigningReports />

          {/* ── Password ────────────────────────────────────────────────── */}
          <Box component="section" aria-labelledby="settings-password" sx={styles.panel}>
            <Box component="h2" id="settings-password" sx={styles.sectionTitle}>
              Change password
            </Box>
            <Box component="p" sx={styles.sectionIntro}>
              Enter your current password, then choose a new one.
            </Box>

            <Message error={passwordError} success={passwordSuccess} />

            <Box sx={styles.fields}>
              <PasswordField
                id="settings-current-password"
                label="Current password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={setCurrentPassword}
              />
              <PasswordField
                id="settings-new-password"
                label="New password"
                autoComplete="new-password"
                value={newPassword}
                onChange={setNewPassword}
                helperText="Must be at least 8 characters"
              />
              <PasswordField
                id="settings-confirm-password"
                label="Confirm new password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={setConfirmPassword}
              />
            </Box>

            <Button sx={styles.button} onClick={handlePasswordUpdate}>
              Update Password
            </Button>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

// ── Sub-components ────────────────────────────────────────────────────────────

/**
 * The public handle shown to other people going to an event (and, later, on a public
 * collection). Picking the first one is free; after that it can change once every 30 days.
 */
function UsernamePanel({ initial, changeableAt: initialChangeableAt }: { initial: string; changeableAt: string | null }) {
  const [saved, setSaved] = useState(initial);
  const [username, setUsername] = useState(initial);
  const [changeableAt, setChangeableAt] = useState<string | null>(initialChangeableAt);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saveUsername, { loading }] = useMutation(SET_USERNAME);
  const locked = !!saved && !!changeableAt && new Date(changeableAt).getTime() > Date.now();
  const unchanged = normalizeUsername(username) === saved;
  const inputError = touched && !unchanged ? usernameError(username) : null;

  const save = async () => {
    setError("");
    setSuccess("");
    setTouched(true);
    const invalid = usernameError(username);
    if (invalid) {
      setError(invalid);
      return;
    }
    try {
      const { data } = await saveUsername({ variables: { username: username.trim() } });
      const next = data?.setUsername?.username ?? normalizeUsername(username);
      setSaved(next);
      setUsername(next);
      setChangeableAt(data?.setUsername?.usernameChangeableAt ?? null);
      setSuccess(saved ? "Username changed" : "Username saved");
    } catch (err: any) {
      setError(apiErrorMessage(err, "Couldn't save your username"));
    }
  };

  return (
    <Box component="section" aria-labelledby="settings-username" sx={styles.panel}>
      <Box component="h2" id="settings-username" sx={styles.sectionTitle}>
        Public username
      </Box>
      <Box component="p" sx={styles.sectionIntro}>
        Shown instead of your name to other people going to the same events, and on your public collection if you
        turn it on. Pick something that isn't your real name or email.
      </Box>
      {saved && (
        <Box component="p" sx={styles.sectionIntro}>
          You can change it once every 30 days. Changing it breaks any links to your collection that you've
          already shared, and the old name may be taken by someone else.
        </Box>
      )}
      <Message error={error} success={success} />
      <Box sx={styles.fields}>
        <Box sx={styles.field}>
          <Box component="label" htmlFor="settings-username-input" sx={styles.fieldLabel}>
            <MonoLabel tracking="tight">Username</MonoLabel>
          </Box>
          <TextField
            id="settings-username-input"
            fullWidth
            size="small"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="e.g. quiet_owl"
            disabled={locked || loading}
            inputProps={{ maxLength: 24, autoComplete: "off", autoCapitalize: "none", spellCheck: false }}
            helperText={
              inputError ??
              (locked && changeableAt
                ? `You can change it again on ${formatChangeDate(changeableAt)}.`
                : "3-24 letters, numbers or underscores.")
            }
            error={!!inputError}
            sx={styles.input}
          />
        </Box>
      </Box>
      <Button sx={styles.button} onClick={save} disabled={locked || loading || unchanged}>
        {saved ? "Change Username" : "Save Username"}
      </Button>
    </Box>
  );
}

/**
 * Whether your username shows on the going list of events you mark going. On by default;
 * saves as soon as it's switched. Single events can still be hidden on their Attendees tab.
 */
function GoingListPanel({ initial, hasUsername }: { initial: boolean; hasUsername: boolean }) {
  const [share, setShare] = useState(initial);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [save, { loading }] = useMutation(SET_SHARE_NAME_WHEN_GOING);

  const toggle = async () => {
    const next = !share;
    setShare(next);
    setError("");
    setSuccess("");
    try {
      await save({ variables: { share: next } });
      setSuccess(next ? "Your username will show on going lists" : "Your username is hidden on going lists");
    } catch (err: any) {
      setShare(!next);
      setError(apiErrorMessage(err, "Couldn't save that. Please try again."));
    }
  };

  return (
    <Box component="section" aria-labelledby="settings-going" sx={styles.panel}>
      <Box component="h2" id="settings-going" sx={styles.sectionTitle}>
        Events you're going to
      </Box>
      <Box component="p" sx={styles.sectionIntro}>
        When you mark that you're going to a signing event, your username is shown to the other signed-in people
        going to it. Nobody else sees it, and it's hidden once the event ends. To hide it for just one event, use
        "Hide my name" on that event's Attendees tab.
        {!hasUsername && " You'll need a username first."}
      </Box>
      <Message error={error} success={success} />
      <Box sx={styles.prefList}>
        <FormControlLabel
          labelPlacement="start"
          control={<Switch checked={share} onChange={toggle} disabled={loading} sx={styles.switch} />}
          label="Show my username to others going to the same events"
          sx={styles.prefRow}
        />
      </Box>
    </Box>
  );
}

/** Used to match people up in group orders, which are coordinated on Discord. */
function DiscordNamePanel({ initial }: { initial: string }) {
  const [discordName, setDiscordName] = useState(initial);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updateDiscordName, { loading }] = useMutation(UPDATE_DISCORD_NAME);
  const inputError = discordNameError(discordName);

  const save = async () => {
    setError("");
    setSuccess("");
    if (inputError) {
      setError(inputError);
      return;
    }
    try {
      const { data } = await updateDiscordName({ variables: { discordName: discordName.trim() || null } });
      setDiscordName(data?.updateDiscordName?.discordName ?? "");
      setSuccess(discordName.trim() ? "Discord name saved" : "Discord name removed");
    } catch (err: any) {
      setError(apiErrorMessage(err, "Couldn't save your Discord name"));
    }
  };

  return (
    <Box component="section" aria-labelledby="settings-discord" sx={styles.panel}>
      <Box component="h2" id="settings-discord" sx={styles.sectionTitle}>
        Discord name
      </Box>
      <Box component="p" sx={styles.sectionIntro}>
        Group orders are coordinated on Discord, so organizers use this to match cards to people.
      </Box>
      <Message error={error} success={success} />
      <Box sx={styles.fields}>
        <Box sx={styles.field}>
          <Box component="label" htmlFor="settings-discord-name" sx={styles.fieldLabel}>
            <MonoLabel tracking="tight">Discord username</MonoLabel>
          </Box>
          <TextField
            id="settings-discord-name"
            fullWidth
            size="small"
            value={discordName}
            onChange={(e) => setDiscordName(e.target.value)}
            placeholder="e.g. card.collector"
            inputProps={{ maxLength: 40, autoComplete: "off" }}
            helperText={inputError ?? undefined}
            error={!!inputError}
            sx={styles.input}
          />
        </Box>
      </Box>
      <Button sx={styles.button} onClick={save} disabled={loading}>
        Save Discord Name
      </Button>
    </Box>
  );
}

function Message({ error, success }: { error: string; success: string }) {
  if (error) {
    return (
      <Box role="alert" sx={[styles.message, styles.messageError]}>
        {error}
      </Box>
    );
  }
  if (success) {
    return (
      <Box role="status" sx={[styles.message, styles.messageSuccess]}>
        {success}
      </Box>
    );
  }
  return null;
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  helperText,
}: {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  helperText?: string;
}) {
  return (
    <Box sx={styles.field}>
      <Box component="label" htmlFor={id} sx={styles.fieldLabel}>
        <MonoLabel tracking="tight">{label}</MonoLabel>
      </Box>
      <TextField
        id={id}
        type="password"
        fullWidth
        size="small"
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        helperText={helperText}
        sx={styles.input}
      />
    </Box>
  );
}

export default Settings;
