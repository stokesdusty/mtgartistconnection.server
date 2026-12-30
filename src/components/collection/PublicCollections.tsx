import { NetworkStatus, useQuery } from "@apollo/client";
import { Link as RouterLink } from "react-router-dom";
import { Box } from "@mui/material";
import { ImageSquare } from "@phosphor-icons/react";
import { GET_PUBLIC_COLLECTIONS } from "../graphql/queries";
import PageMeta from "../shared/PageMeta";
import MonoLabel from "../shared/MonoLabel";
import EmptyState from "../shared/EmptyState";
import { collectionPath, DIRECTORY_PAGE_SIZE, PublicCollectionSummary } from "../../utils/publicCollections";
import { publicCollectionStyles as styles } from "../../styles/public-collection-styles";
import { collectionPhotoStyles } from "../../styles/collection-photo-styles";
import { settingsStyles } from "../../styles/settings-styles";

// /collections: every public collection, by username, each linking to its page. Works signed out.

const photoCount = (n: number) => (n === 0 ? "No photos yet" : `${n} ${n === 1 ? "photo" : "photos"}`);

const PublicCollections = () => {
  const { data, error, loading, fetchMore, networkStatus, refetch } = useQuery(GET_PUBLIC_COLLECTIONS, {
    variables: { offset: 0, limit: DIRECTORY_PAGE_SIZE },
    notifyOnNetworkStatusChange: true,
  });
  const collections: PublicCollectionSummary[] = data?.publicCollections?.collections ?? [];
  const loadingMore = networkStatus === NetworkStatus.fetchMore;

  const loadMore = () =>
    fetchMore({
      variables: { offset: collections.length },
      updateQuery: (prev, { fetchMoreResult }) => {
        if (!fetchMoreResult?.publicCollections) return prev;
        const seen = new Set(prev.publicCollections.collections.map((c: PublicCollectionSummary) => c.username));
        return {
          publicCollections: {
            ...fetchMoreResult.publicCollections,
            collections: [
              ...prev.publicCollections.collections,
              ...fetchMoreResult.publicCollections.collections.filter((c: PublicCollectionSummary) => !seen.has(c.username)),
            ],
          },
        };
      },
    });

  return (
    <Box sx={styles.page}>
      <PageMeta
        title="Public collections"
        description="Collectors' signed cards, alters and artist proofs, shared on MtG Artist Connection."
        path="/collections"
      />
      <Box sx={styles.inner}>
        <MonoLabel tone="accent" size={12} tracking="wide">Collections</MonoLabel>
        <Box component="h1" sx={styles.title}>Public collections</Box>
        <Box component="p" sx={styles.intro}>
          Signed cards, alters and artist proofs that collectors have chosen to share.
        </Box>

        {error && collections.length === 0 ? (
          <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError]}>
            Couldn't load collections.{" "}
            <Box component="button" type="button" onClick={() => refetch()} sx={[collectionPhotoStyles.secondaryButton, { minHeight: 32, ml: "6px" }]}>
              Try again
            </Box>
          </Box>
        ) : loading && collections.length === 0 ? (
          <Box role="status" sx={collectionPhotoStyles.sectionIntro}>Loading collections…</Box>
        ) : collections.length === 0 ? (
          <EmptyState
            headline="No public collections yet"
            body="Make yours public from Your collection to be the first."
            action={{ label: "Go to Your collection", href: "/yourcards?tab=public" }}
            sx={{ mt: "24px" }}
          />
        ) : (
          <Box component="ul" aria-label="Public collections" sx={styles.directory}>
            {collections.map((c) => (
              <li key={c.username}>
                <Box component={RouterLink} to={collectionPath(c.username)} sx={styles.directoryCard}>
                  <Box sx={styles.directoryCover}>
                    {c.coverUrl ? (
                      <img
                        src={c.coverUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width={c.coverWidth ?? undefined}
                        height={c.coverHeight ?? undefined}
                      />
                    ) : (
                      <ImageSquare size={24} aria-hidden />
                    )}
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Box component="h2" sx={styles.directoryName}>{c.username}</Box>
                    <Box component="p" sx={styles.directoryMeta}>{photoCount(c.photoCount)}</Box>
                    {c.bio && <Box component="p" sx={styles.directoryBio}>{c.bio}</Box>}
                  </Box>
                </Box>
              </li>
            ))}
          </Box>
        )}

        {data?.publicCollections?.hasMore && (
          <Box sx={styles.more}>
            <Box component="button" type="button" onClick={loadMore} disabled={loadingMore} sx={collectionPhotoStyles.secondaryButton}>
              {loadingMore ? "Loading…" : "Load more"}
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default PublicCollections;
