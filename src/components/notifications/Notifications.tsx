import { useEffect, useRef } from "react";
import { NetworkStatus, useMutation, useQuery } from "@apollo/client";
import { useSelector } from "react-redux";
import { Link as RouterLink } from "react-router-dom";
import { Box } from "@mui/material";
import { ChatCircle, Heart } from "@phosphor-icons/react";
import { RootState } from "../../store/store";
import { GET_MY_NOTIFICATIONS } from "../graphql/queries";
import { MARK_NOTIFICATIONS_READ } from "../graphql/mutations";
import PageMeta from "../shared/PageMeta";
import MonoLabel from "../shared/MonoLabel";
import EmptyState from "../shared/EmptyState";
import { AppNotification, notificationLink, notificationText } from "../../utils/notifications";
import { commentTime } from "../../utils/collectionSocial";
import { notificationStyles as styles } from "../../styles/notification-styles";
import { publicCollectionStyles } from "../../styles/public-collection-styles";
import { collectionPhotoStyles } from "../../styles/collection-photo-styles";
import { settingsStyles } from "../../styles/settings-styles";

// /notifications: likes and comments on your public collection. Opening the page marks them
// all read; the ones that were new keep their highlight until you leave.

const Notifications = () => {
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const { data, error, loading, fetchMore, networkStatus, refetch } = useQuery(GET_MY_NOTIFICATIONS, {
    variables: { offset: 0 },
    skip: !isLoggedIn,
    fetchPolicy: "network-only",
    notifyOnNetworkStatusChange: true,
  });
  // The header's bell updates from this.
  const [markRead] = useMutation(MARK_NOTIFICATIONS_READ, { refetchQueries: ["unreadNotificationCount"] });
  const marked = useRef(false);

  const list = data?.myNotifications;
  const notifications: AppNotification[] = list?.notifications ?? [];

  useEffect(() => {
    if (!list || marked.current || list.unreadCount === 0) return;
    marked.current = true;
    markRead().catch(() => undefined);
  }, [list, markRead]);

  if (!isLoggedIn) {
    return (
      <Box sx={publicCollectionStyles.page}>
        <PageMeta title="Notifications" description="Likes and comments on your collection." path="/notifications" />
        <Box sx={styles.inner}>
          <EmptyState
            headline="Sign in to see your notifications"
            body="You'll find likes and comments on your public collection here."
            action={{ label: "Sign in", href: `/auth?redirect=${encodeURIComponent("/notifications")}` }}
            sx={{ mt: "40px" }}
          />
        </Box>
      </Box>
    );
  }

  const loadingMore = networkStatus === NetworkStatus.fetchMore;
  const loadMore = () =>
    fetchMore({
      variables: { offset: notifications.length },
      updateQuery: (prev, { fetchMoreResult }) => {
        if (!fetchMoreResult?.myNotifications) return prev;
        const seen = new Set(prev.myNotifications.notifications.map((n: AppNotification) => n.id));
        return {
          myNotifications: {
            ...fetchMoreResult.myNotifications,
            // The first page's count, from before they were marked read.
            unreadCount: prev.myNotifications.unreadCount,
            notifications: [
              ...prev.myNotifications.notifications,
              ...fetchMoreResult.myNotifications.notifications.filter((n: AppNotification) => !seen.has(n.id)),
            ],
          },
        };
      },
    });

  return (
    <Box sx={publicCollectionStyles.page}>
      <PageMeta title="Notifications" description="Likes and comments on your collection." path="/notifications" />
      <Box sx={styles.inner}>
        <MonoLabel tone="accent" size={12} tracking="wide">
          {list?.unreadCount ? `${list.unreadCount} new` : "Notifications"}
        </MonoLabel>
        <Box component="h1" sx={publicCollectionStyles.title}>Notifications</Box>
        <Box component="p" sx={publicCollectionStyles.intro}>
          Likes and comments on your public collection and its photos. You can also get them in your daily email:
          turn on "Likes and comments" in <Box component={RouterLink} to="/settings" sx={{ color: "inherit" }}>Settings</Box>.
        </Box>

        {error && !list ? (
          <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError]}>
            Couldn't load your notifications.{" "}
            <Box component="button" type="button" onClick={() => refetch()} sx={[collectionPhotoStyles.secondaryButton, { minHeight: 32, ml: "6px" }]}>
              Try again
            </Box>
          </Box>
        ) : !list && loading ? (
          <Box role="status" sx={collectionPhotoStyles.sectionIntro}>Loading notifications…</Box>
        ) : notifications.length === 0 ? (
          <EmptyState
            headline="Nothing yet"
            body="When someone likes or comments on your public collection, you'll see it here."
            action={{ label: "Go to Your collection", href: "/yourcards?tab=public" }}
            sx={{ mt: "24px" }}
          />
        ) : (
          <Box component="ul" aria-label="Notifications" sx={styles.list}>
            {notifications.map((n) => {
              const Icon = n.type === "collection_like" ? Heart : ChatCircle;
              return (
                <li key={n.id}>
                  <Box component={RouterLink} to={notificationLink(n, list?.username ?? null)} sx={[styles.item, !n.read && styles.itemNew]}>
                    <Box sx={[styles.icon, !n.read && styles.iconNew]}>
                      <Icon size={18} weight={n.type === "collection_like" ? "fill" : "regular"} aria-hidden />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Box component="span" sx={styles.text}>
                        {!n.read && <Box component="span" sx={styles.srOnly}>New: </Box>}
                        {notificationText(n)}
                      </Box>
                      <Box component="time" dateTime={n.updatedAt} sx={styles.time}>{commentTime(n.updatedAt)}</Box>
                    </Box>
                  </Box>
                </li>
              );
            })}
          </Box>
        )}

        {list?.hasMore && (
          <Box sx={publicCollectionStyles.more}>
            <Box component="button" type="button" onClick={loadMore} disabled={loadingMore} sx={collectionPhotoStyles.secondaryButton}>
              {loadingMore ? "Loading…" : "Load more"}
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default Notifications;
