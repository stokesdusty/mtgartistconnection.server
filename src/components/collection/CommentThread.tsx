import { FormEvent, useId, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { useSelector } from "react-redux";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { Box, Button, TextField } from "@mui/material";
import { RootState } from "../../store/store";
import { GET_COLLECTION_COMMENTS } from "../graphql/queries";
import { ADD_COLLECTION_COMMENT, DELETE_COLLECTION_COMMENT } from "../graphql/mutations";
import { apiErrorMessage } from "../../utils/apiErrors";
import { CollectionComment, commentError, commentTime, MAX_COMMENT_LENGTH } from "../../utils/collectionSocial";
import { publicCollectionStyles as styles } from "../../styles/public-collection-styles";
import { collectionPhotoStyles } from "../../styles/collection-photo-styles";
import { settingsStyles } from "../../styles/settings-styles";
import { vault } from "../../styles/design-tokens";

/**
 * The comments on a public collection (photoId null) or one of its photos, oldest first, with
 * a box to add one. Anyone can read; signing in is needed to write. Each comment can be removed
 * by its author, the collection's owner or an admin (the API says which, as canDelete).
 * onCountChange reports +1 and -1 so the page's counts keep up.
 */
const CommentThread = ({
  username,
  photoId,
  heading = "Comments",
  small = false,
  onCountChange,
}: {
  username: string;
  photoId: string | null;
  heading?: string;
  small?: boolean;
  onCountChange?: (delta: number) => void;
}) => {
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const location = useLocation();
  const headingId = useId();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<CollectionComment[]>([]);
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const { data, error: loadError, loading, fetchMore, refetch } = useQuery(GET_COLLECTION_COMMENTS, {
    variables: { username, photoId, offset: 0 },
    fetchPolicy: "network-only",
    notifyOnNetworkStatusChange: true,
  });
  const [addComment, { loading: posting }] = useMutation(ADD_COLLECTION_COMMENT);
  const [deleteComment, { loading: deleting }] = useMutation(DELETE_COLLECTION_COMMENT);

  const loaded: CollectionComment[] = useMemo(() => data?.collectionComments?.comments ?? [], [data]);
  const comments = useMemo(() => {
    const seen = new Set<string>();
    return [...loaded, ...added].filter((c) => {
      if (seen.has(c.id) || removed.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
  }, [loaded, added, removed]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = commentError(body);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    try {
      const result = await addComment({ variables: { username, photoId, body: body.trim() } });
      const comment = result.data?.addCollectionComment as CollectionComment | undefined;
      if (comment) {
        setAdded((list) => [...list, comment]);
        setBody("");
        onCountChange?.(1);
      }
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't post your comment. Try again."));
    }
  };

  const remove = async (id: string) => {
    setRemoveError(null);
    try {
      const result = await deleteComment({ variables: { id } });
      const answer = result.data?.deleteCollectionComment;
      if (!answer?.success) {
        setRemoveError(answer?.message || "Couldn't remove that comment.");
        return;
      }
      setRemoved((set) => new Set(set).add(id));
      setConfirming(null);
      onCountChange?.(-1);
    } catch (err) {
      setRemoveError(apiErrorMessage(err, "Couldn't remove that comment. Try again."));
    }
  };

  const loadMore = () =>
    fetchMore({
      variables: { offset: loaded.length },
      updateQuery: (prev, { fetchMoreResult }) => {
        if (!fetchMoreResult?.collectionComments) return prev;
        const seen = new Set(prev.collectionComments.comments.map((c: CollectionComment) => c.id));
        return {
          collectionComments: {
            ...fetchMoreResult.collectionComments,
            comments: [
              ...prev.collectionComments.comments,
              ...fetchMoreResult.collectionComments.comments.filter((c: CollectionComment) => !seen.has(c.id)),
            ],
          },
        };
      },
    });

  const signIn = `/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`;

  return (
    <Box component="section" aria-labelledby={headingId}>
      <Box component={small ? "h3" : "h2"} id={headingId} sx={[styles.commentsTitle, small && styles.commentsTitleSmall]}>
        {heading}
      </Box>

      {loadError && !data ? (
        <Box role="alert" sx={[styles.commentEmpty, { color: vault.danger }]}>
          Couldn't load comments.{" "}
          <Box component="button" type="button" onClick={() => refetch()} sx={styles.linkButton}>Try again</Box>
        </Box>
      ) : !data && loading ? (
        <Box role="status" sx={styles.commentEmpty}>Loading comments…</Box>
      ) : comments.length === 0 ? (
        <Box component="p" sx={styles.commentEmpty}>No comments yet.</Box>
      ) : (
        <Box component="ul" sx={styles.commentList}>
          {comments.map((c) => (
            <Box component="li" key={c.id} sx={styles.comment}>
              <Box sx={styles.commentHead}>
                <Box component="span" sx={styles.commentAuthor}>{c.username ?? "Former member"}</Box>
                <Box component="time" dateTime={c.createdAt} sx={styles.commentTime}>{commentTime(c.createdAt)}</Box>
                {c.canDelete && (
                  <Box sx={styles.commentRemove}>
                    {confirming === c.id ? (
                      <>
                        <Box
                          component="button"
                          type="button"
                          onClick={() => remove(c.id)}
                          disabled={deleting}
                          sx={[styles.linkButton, { color: vault.danger, mr: "10px" }]}
                        >
                          {deleting ? "Removing…" : "Yes, remove"}
                        </Box>
                        <Box component="button" type="button" onClick={() => setConfirming(null)} sx={styles.linkButton}>Keep</Box>
                      </>
                    ) : (
                      <Box
                        component="button"
                        type="button"
                        onClick={() => { setRemoveError(null); setConfirming(c.id); }}
                        aria-label={`Remove comment by ${c.username ?? "a former member"}`}
                        sx={styles.linkButton}
                      >
                        Remove
                      </Box>
                    )}
                  </Box>
                )}
              </Box>
              <Box component="p" sx={styles.commentBody}>{c.body}</Box>
            </Box>
          ))}
        </Box>
      )}
      {removeError && <Box role="alert" sx={styles.socialError}>{removeError}</Box>}

      {data?.collectionComments?.hasMore && (
        <Box sx={{ mb: "16px" }}>
          <Box component="button" type="button" onClick={loadMore} disabled={loading} sx={collectionPhotoStyles.secondaryButton}>
            {loading ? "Loading…" : "Show more comments"}
          </Box>
        </Box>
      )}

      {isLoggedIn ? (
        <Box component="form" onSubmit={submit} noValidate sx={styles.commentForm}>
          <TextField
            fullWidth
            multiline
            minRows={small ? 2 : 3}
            label="Add a comment"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            inputProps={{ maxLength: MAX_COMMENT_LENGTH }}
            helperText={`${body.trim().length}/${MAX_COMMENT_LENGTH}. Be kind: no contact details.`}
            sx={[settingsStyles.input, { "& .MuiInputLabel-root": { color: vault.muted }, "& .MuiInputLabel-root.Mui-focused": { color: vault.accentText } }]}
          />
          {error && <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError, { m: 0 }]}>{error}</Box>}
          <Box sx={styles.commentFormActions}>
            <Button type="submit" disabled={posting} sx={[settingsStyles.button, styles.disabledButton]}>
              {posting ? "Posting…" : "Post comment"}
            </Button>
          </Box>
        </Box>
      ) : (
        <Box component="p" sx={styles.commentEmpty}>
          <Box component={RouterLink} to={signIn} sx={{ color: vault.accentText }}>Sign in</Box> to comment.
        </Box>
      )}
    </Box>
  );
};

export default CommentThread;
