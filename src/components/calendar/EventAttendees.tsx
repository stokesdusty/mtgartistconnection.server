import { FormEvent, useState } from "react";
import { Box, TextField } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useMutation, useQuery } from "@apollo/client";
import { ArrowRight, EyeSlash, Ticket } from "@phosphor-icons/react";
import { GET_EVENT_ATTENDEES, GET_MY_EVENT_SHARING } from "../graphql/queries";
import { SET_EVENT_NAME_SHARING, SET_USERNAME } from "../graphql/mutations";
import { eventDetailStyles as styles } from "../../styles/event-detail-styles";
import { usernameError } from "../../utils/usernames";
import { collectionPath } from "../../utils/publicCollections";
import MonoLabel from "../shared/MonoLabel";
import { SkeletonBar } from "../shared/Skeletons";
import { apiErrorMessage } from "../../utils/apiErrors";

interface Attendee {
  username: string;
  isMe: boolean;
  publicPhotoCount: number | null;
}

interface EventAttendeesProps {
  eventId: string;
  isLoggedIn: boolean;
  isAttending: boolean;
  /** Everyone marked going (the public count); undefined while loading. */
  goingCount: number | undefined;
  /** Marks the user going, or sends signed-out visitors to sign in and back. */
  onAttend: () => void;
  attendError: boolean;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * The "Attendees" tab. Names are only shown to signed-in people who are going, and only
 * for attendees showing theirs for this event (on when they mark going, unless they turned
 * that off in Settings or hid it here); everyone else sees the count.
 */
const EventAttendees = ({ eventId, isLoggedIn, isAttending, goingCount, onAttend, attendError }: EventAttendeesProps) => {
  if (!isLoggedIn || !isAttending) {
    return (
      <Box>
        {goingCount === undefined ? (
          <SkeletonBar width={160} height={28} sx={{ mb: 1 }} />
        ) : (
          <Box component="p" sx={styles.attendeesCount}>{plural(goingCount, 'person', 'people')} going</Box>
        )}
        <Box component="p" sx={styles.attendeesIntro}>
          Names are only shown to signed-in people who have marked that they're going. Mark yourself as going to
          see who else will be there. Your username will be shown to them too; you can hide it here or turn that
          off in Settings.
        </Box>
        <Box
          component="button"
          type="button"
          onClick={onAttend}
          aria-pressed={false}
          sx={[styles.attendButton, styles.attendeesAttend]}
        >
          <Ticket size={16} aria-hidden />
          I'm going
        </Box>
        {attendError && (
          <Box component="p" role="alert" sx={styles.attendError}>
            Couldn't save that. Please try again.
          </Box>
        )}
        {!isLoggedIn && (
          <Box component="p" sx={styles.attendeesNote}>You'll be asked to sign in first, then brought back here.</Box>
        )}
      </Box>
    );
  }
  return <GoingView eventId={eventId} />;
};

/** For people going: who's sharing their name, and the panel to share or hide your own. */
function GoingView({ eventId }: { eventId: string }) {
  // no-cache: other people's usernames must never be written to the persisted cache.
  const { data, loading, error, refetch } = useQuery(GET_EVENT_ATTENDEES, {
    variables: { eventId },
    fetchPolicy: "no-cache",
    notifyOnNetworkStatusChange: true,
  });
  // This view mounts when the user marks going, so cache-and-network picks up the
  // server's sharing state (unmarking an event clears it there).
  const { data: meData, loading: meLoading, error: meError, refetch: refetchMe } = useQuery(GET_MY_EVENT_SHARING, {
    fetchPolicy: "cache-and-network",
  });

  const me = meData?.me;
  const sharing: boolean = !!me?.sharedEvents?.includes(eventId);
  const result = data?.eventAttendees as { total: number; sharedCount: number; attendees: Attendee[] } | undefined;

  return (
    <Box sx={styles.attendeesLayout}>
      <Box>
        {loading && !result ? (
          <Box role="status" aria-label="Loading who's going">
            <SkeletonBar width={160} height={28} sx={{ mb: 2 }} />
            {Array.from({ length: 3 }, (_, i) => <SkeletonBar key={i} width="100%" height={44} sx={{ mb: 1 }} />)}
          </Box>
        ) : error && !result ? (
          <Box component="p" role="alert" sx={styles.attendeesError}>
            Couldn't load who's going.
            <Box component="button" type="button" onClick={() => refetch()} sx={[styles.outlineButton, { width: 'auto' }]}>
              Try again
            </Box>
          </Box>
        ) : result ? (
          <AttendeeList total={result.total} attendees={result.attendees} meHidden={!sharing} />
        ) : null}
      </Box>

      <SharePanel
        eventId={eventId}
        loading={meLoading && !me}
        loadFailed={!!meError && !me}
        onRetry={() => refetchMe()}
        username={me?.username ?? null}
        sharing={sharing}
        othersGoing={result ? Math.max(0, result.total - 1) : undefined}
        onChanged={() => refetch()}
      />
    </Box>
  );
}

function AttendeeList({ total, attendees, meHidden }: { total: number; attendees: Attendee[]; meHidden: boolean }) {
  const hidden = Math.max(0, total - attendees.length);
  return (
    <>
      <Box component="p" sx={styles.attendeesCount}>{plural(total, 'person', 'people')} going</Box>
      {attendees.length > 0 ? (
        <Box component="ul" aria-label="People showing their name" sx={styles.attendeeList}>
          {attendees.map((a) => (
            <Box component="li" key={a.username} sx={styles.attendeeRow}>
              <Box component="span" aria-hidden sx={styles.attendeeInitial}>{a.username.charAt(0)}</Box>
              <Box component="span" sx={styles.attendeeName}>{a.username}</Box>
              {a.isMe && <MonoLabel size={11} tracking="tight" sx={styles.youTag}>You</MonoLabel>}
              {a.publicPhotoCount !== null && (
                <Box
                  component={RouterLink}
                  to={collectionPath(a.username)}
                  aria-label={`${a.username}'s collection, ${plural(a.publicPhotoCount, 'photo', 'photos')}`}
                  sx={styles.collectionLink}
                >
                  {plural(a.publicPhotoCount, 'photo', 'photos')}
                  <ArrowRight size={13} aria-hidden />
                </Box>
              )}
            </Box>
          ))}
        </Box>
      ) : (
        <Box component="p" sx={styles.attendeesIntro}>No one is showing their name yet.</Box>
      )}
      {hidden > 0 && (
        <Box component="p" sx={styles.hiddenNote}>
          <EyeSlash size={16} aria-hidden />
          {plural(hidden, 'person is', 'people are')} going with their name hidden
          {meHidden ? ', including you.' : '.'}
        </Box>
      )}
    </>
  );
}

interface SharePanelProps {
  eventId: string;
  loading: boolean;
  /** Without the user's own details we can't tell if they have a username, so offer nothing. */
  loadFailed: boolean;
  onRetry: () => void;
  username: string | null;
  sharing: boolean;
  othersGoing: number | undefined;
  onChanged: () => void;
}

function SharePanel({ eventId, loading, loadFailed, onRetry, username, sharing, othersGoing, onChanged }: SharePanelProps) {
  const [draft, setDraft] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [saveUsername, { loading: savingUsername }] = useMutation(SET_USERNAME);
  const [setSharing, { loading: savingSharing }] = useMutation(SET_EVENT_NAME_SHARING);
  const busy = savingUsername || savingSharing;
  const draftError = touched ? usernameError(draft) : null;

  const change = async (next: boolean) => {
    setError("");
    try {
      if (next && !username) {
        setTouched(true);
        const invalid = usernameError(draft);
        if (invalid) return;
        await saveUsername({ variables: { username: draft.trim() } });
      }
      await setSharing({ variables: { eventId, sharing: next } });
      onChanged();
    } catch (err: any) {
      setError(apiErrorMessage(err, "Couldn't save that. Please try again."));
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    change(true);
  };

  return (
    <Box component="aside" aria-labelledby="share-name-title" sx={styles.sharePanel}>
      <Box component="h3" id="share-name-title" sx={styles.sharePanelTitle}>
        Let others know you'll be there?
      </Box>
      {loading ? (
        <SkeletonBar width="100%" height={80} />
      ) : loadFailed ? (
        <>
          <Box component="p" role="alert" sx={styles.sharePanelText}>Couldn't load your sharing settings.</Box>
          <Box component="button" type="button" onClick={onRetry} sx={styles.outlineButton}>Try again</Box>
        </>
      ) : sharing ? (
        <>
          <Box component="p" sx={styles.sharePanelText}>
            You're showing your username, <strong>{username}</strong>. Only signed-in people who've marked they're
            going to this event can see it
            {othersGoing !== undefined ? ` (${plural(othersGoing, 'other person', 'other people')} right now)` : ''}.
            It's hidden from everyone once the event ends. To stop showing it for every event you mark going,
            turn it off in <RouterLink to="/settings">Settings</RouterLink>.
          </Box>
          {error && <Box component="p" role="alert" sx={styles.shareError}>{error}</Box>}
          <Box component="button" type="button" onClick={() => change(false)} disabled={busy} sx={styles.outlineButton}>
            <EyeSlash size={16} aria-hidden />
            Hide my name
          </Box>
        </>
      ) : (
        <Box component="form" onSubmit={submit} noValidate>
          <Box component="p" sx={styles.sharePanelText}>
            {username ? (
              <>Show your username, <strong>{username}</strong>, to the other signed-in people going to this event. </>
            ) : (
              <>Pick a username to show to the other signed-in people going to this event. </>
            )}
            Nobody else will see it, and you can hide it again at any time.
          </Box>
          {!username && (
            <Box sx={styles.shareField}>
              <Box component="label" htmlFor="share-username" sx={styles.shareFieldLabel}>
                <MonoLabel tracking="tight">Username</MonoLabel>
              </Box>
              <TextField
                id="share-username"
                size="small"
                fullWidth
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => draft && setTouched(true)}
                error={!!draftError}
                helperText={draftError ?? "3-24 letters, numbers or underscores. Not your real name or email."}
                inputProps={{ maxLength: 24, autoComplete: "off", autoCapitalize: "none", spellCheck: false }}
                disabled={busy}
                sx={styles.shareInput}
              />
            </Box>
          )}
          {error && <Box component="p" role="alert" sx={styles.shareError}>{error}</Box>}
          <Box component="button" type="submit" disabled={busy} sx={styles.calendarButton}>
            Show my name for this event
          </Box>
          {!username && (
            <Box component="p" sx={styles.shareFootnote}>
              You can change your username in Settings, but only once every 30 days.
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}

export default EventAttendees;
