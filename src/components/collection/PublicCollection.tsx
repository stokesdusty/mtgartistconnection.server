import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NetworkStatus, useQuery } from "@apollo/client";
import { useSelector } from "react-redux";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Box } from "@mui/material";
import { Check, LinkSimple, Flag } from "@phosphor-icons/react";
import { RootState } from "../../store/store";
import { GET_PUBLIC_COLLECTION } from "../graphql/queries";
import PageMeta from "../shared/PageMeta";
import MonoLabel from "../shared/MonoLabel";
import FilterChip from "../shared/FilterChip";
import EmptyState from "../shared/EmptyState";
import PhotoViewer from "./PhotoViewer";
import ReportDialog, { ReportTarget } from "./ReportDialog";
import PhotoSizeToggle, { usePhotoSize } from "./PhotoSizeToggle";
import { kindLabel } from "../../utils/collectionPhotos";
import { apiErrorMessage } from "../../utils/apiErrors";
import {
  COLLECTION_NOT_FOUND,
  COLLECTION_PAGE_SIZE,
  collectionPath,
  collectionShareUrl,
  creditLine,
  filterCount,
  FOLDER_PARAM,
  KIND_FILTERS,
  KindFilter,
  PAGE_REPORT,
  PublicCollection as Collection,
  PublicPhoto,
  REPORT_PARAM,
} from "../../utils/publicCollections";
import { publicCollectionStyles as styles } from "../../styles/public-collection-styles";
import { collectionPhotoStyles } from "../../styles/collection-photo-styles";
import { settingsStyles } from "../../styles/settings-styles";

// /u/:username: a member's public collection (SOCIAL_FEATURES.md, Part 3). Works signed out.
// The API answers an unknown username and a collection that's off in exactly the same way,
// and so does this page.

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const PublicCollection = () => {
  const { username: rawUsername = "" } = useParams<{ username: string }>();
  const username = rawUsername.trim().toLowerCase();
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filter, setFilter] = useState<KindFilter>("all");
  const [size, setSize] = usePhotoSize();
  const compact = size === "compact";
  // The folder is in the address, so a folder can be linked to. One that's gone shows everything.
  const folderParam = searchParams.get(FOLDER_PARAM);
  const [viewing, setViewing] = useState<number | null>(null);
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  const tiles = useRef(new Map<string, HTMLButtonElement>());
  // Where focus goes when the report dialog closes.
  const reportReturn = useRef<HTMLElement | null>(null);

  const { data, previousData, error, loading, fetchMore, networkStatus, refetch } = useQuery(GET_PUBLIC_COLLECTION, {
    variables: { username, kind: filter === "all" ? null : filter, folder: folderParam, offset: 0, limit: COLLECTION_PAGE_SIZE },
    skip: !username,
    notifyOnNetworkStatusChange: true,
  });
  const collection: Collection | undefined = data?.publicCollection ?? previousData?.publicCollection;
  const photos: PublicPhoto[] = useMemo(() => data?.publicCollection?.photos ?? [], [data]);
  const notFound = !username || (!!error && apiErrorMessage(error) === COLLECTION_NOT_FOUND);
  const folders = collection?.folders ?? [];
  const folder = folders.find((f) => f.id === folderParam) ?? null;

  const chooseFolder = (id: string | null) => {
    setViewing(null);
    const next = new URLSearchParams(searchParams);
    if (id) next.set(FOLDER_PARAM, id);
    else next.delete(FOLDER_PARAM);
    setSearchParams(next);
  };

  // Coming back from signing in to make a report: open it, then tidy the address.
  const pendingReport = searchParams.get(REPORT_PARAM);
  useEffect(() => {
    if (!pendingReport || !isLoggedIn || !data?.publicCollection) return;
    const photo = photos.find((p) => p.id === pendingReport);
    setReporting(pendingReport === PAGE_REPORT ? { photoId: null } : { photoId: pendingReport, cardName: photo?.cardName ?? null });
    const next = new URLSearchParams(searchParams);
    next.delete(REPORT_PARAM);
    setSearchParams(next, { replace: true });
  }, [pendingReport, isLoggedIn, data, photos, searchParams, setSearchParams]);

  const startReport = (target: ReportTarget, from: HTMLElement | null) => {
    if (!isLoggedIn) {
      const back = `${location.pathname}?${REPORT_PARAM}=${encodeURIComponent(target.photoId ?? PAGE_REPORT)}`;
      navigate(`/auth?redirect=${encodeURIComponent(back)}`);
      return;
    }
    reportReturn.current = from;
    setReporting(target);
  };

  const closeViewer = useCallback(() => {
    const photo = viewing === null ? null : photos[viewing];
    setViewing(null);
    if (photo) requestAnimationFrame(() => tiles.current.get(photo.id)?.focus());
  }, [viewing, photos]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(collectionShareUrl(username));
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
  };

  const loadMore = () =>
    fetchMore({
      variables: { offset: photos.length },
      updateQuery: (prev, { fetchMoreResult }) => {
        if (!fetchMoreResult?.publicCollection) return prev;
        const seen = new Set(prev.publicCollection.photos.map((p: PublicPhoto) => p.id));
        return {
          publicCollection: {
            ...fetchMoreResult.publicCollection,
            photos: [
              ...prev.publicCollection.photos,
              ...fetchMoreResult.publicCollection.photos.filter((p: PublicPhoto) => !seen.has(p.id)),
            ],
          },
        };
      },
    });

  if (notFound) {
    return (
      <Box sx={styles.page}>
        <PageMeta title="Collection not found" description="This collection isn't available." path={collectionPath(username || rawUsername)} />
        <Box sx={styles.inner}>
          <EmptyState
            headline="This collection isn't available"
            body="The link may be wrong, or the collection isn't public."
            action={{ label: "Back to the site", href: "/" }}
            sx={{ mt: "40px" }}
          />
        </Box>
      </Box>
    );
  }

  if (!collection) {
    return (
      <Box sx={styles.page}>
        <Box sx={styles.inner}>
          {error ? (
            <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError]}>
              Couldn't load this collection.{" "}
              <Box component="button" type="button" onClick={() => refetch()} sx={[collectionPhotoStyles.secondaryButton, { minHeight: 32, ml: "6px" }]}>
                Try again
              </Box>
            </Box>
          ) : (
            <Box role="status" sx={collectionPhotoStyles.sectionIntro}>Loading the collection…</Box>
          )}
        </Box>
      </Box>
    );
  }

  const total = collection.total;
  const countText = plural(total, "photo");
  const description = collection.bio
    ? `${collection.bio} · ${countText} of signed cards, alters and painted artist proofs.`
    : `${collection.username}'s collection: ${countText} of signed cards, alters and painted artist proofs.`;
  const switching = loading && networkStatus !== NetworkStatus.fetchMore && !data;
  const loadingMore = networkStatus === NetworkStatus.fetchMore;

  return (
    <Box sx={styles.page}>
      <PageMeta
        title={`${collection.username}'s collection`}
        description={description}
        path={collectionPath(collection.username)}
        image={collection.photos[0]?.imageUrl}
      />
      <Box sx={styles.inner}>
        <Box component="header" sx={styles.header}>
          <Box sx={{ minWidth: 0 }}>
            <MonoLabel tone="accent" size={12} tracking="wide">Collection · {countText}</MonoLabel>
            <Box component="h1" sx={styles.title}>{collection.username}</Box>
            {collection.bio && <Box component="p" sx={styles.bio}>{collection.bio}</Box>}
          </Box>
          <Box sx={styles.headerActions}>
            <Box component="button" type="button" onClick={copyLink} sx={collectionPhotoStyles.secondaryButton}>
              {copied === "ok" ? <Check size={16} aria-hidden /> : <LinkSimple size={16} aria-hidden />}
              {copied === "ok" ? "Link copied" : "Copy link"}
            </Box>
            <Box
              component="button"
              type="button"
              onClick={(e) => startReport({ photoId: null }, e.currentTarget)}
              sx={collectionPhotoStyles.secondaryButton}
            >
              <Flag size={16} aria-hidden /> Report
            </Box>
          </Box>
        </Box>
        <Box aria-live="polite" sx={{ mt: "-16px", mb: "16px", minHeight: 0 }}>
          {copied === "failed" && (
            <Box component="p" sx={{ m: 0, fontSize: 13, color: "inherit" }}>
              Couldn't copy. The link is {collectionShareUrl(username)}
            </Box>
          )}
        </Box>

        {folders.length > 0 && (
          <Box role="group" aria-label="Folders" sx={[styles.filters, { mb: "12px" }]}>
            <FilterChip active={!folder} count={total} onClick={() => chooseFolder(null)}>All photos</FilterChip>
            {folders.map((f) => (
              <FilterChip key={f.id} active={folder?.id === f.id} count={f.count} onClick={() => chooseFolder(f.id)}>
                {f.name}
              </FilterChip>
            ))}
          </Box>
        )}

        <Box sx={styles.filterRow}>
        <Box role="group" aria-label="Show photos of" sx={[styles.filters, { mb: 0 }]}>
          {KIND_FILTERS.map((f) => (
            <FilterChip
              key={f.value}
              active={filter === f.value}
              count={filterCount(collection.counts, f.value)}
              onClick={() => { setViewing(null); setFilter(f.value); }}
            >
              {f.label}
            </FilterChip>
          ))}
        </Box>
        <PhotoSizeToggle value={size} onChange={setSize} />
        </Box>

        {switching ? (
          <Box role="status" sx={collectionPhotoStyles.sectionIntro}>Loading photos…</Box>
        ) : photos.length === 0 ? (
          <Box component="p" sx={collectionPhotoStyles.sectionIntro}>
            {folder
              ? filter === "all" ? "No photos in this folder yet." : "No photos of this kind in this folder."
              : filter === "all" ? `${collection.username} hasn't shared any photos yet.` : "No photos of this kind yet."}
          </Box>
        ) : (
          <Box
            component="ul"
            aria-label={folder ? `${collection.username}'s photos in ${folder.name}` : `${collection.username}'s photos`}
            sx={[collectionPhotoStyles.grid, compact && collectionPhotoStyles.gridCompact]}
          >
            {photos.map((photo, i) => {
              const credit = creditLine(photo);
              return (
                <Box component="li" key={photo.id} sx={collectionPhotoStyles.tile}>
                  <Box
                    component="button"
                    type="button"
                    ref={(el: HTMLButtonElement | null) => {
                      if (el) tiles.current.set(photo.id, el);
                      else tiles.current.delete(photo.id);
                    }}
                    onClick={() => setViewing(i)}
                    aria-label={`View larger: ${kindLabel(photo.kind)}, ${photo.cardName}`}
                    sx={[collectionPhotoStyles.tileImage, styles.tileButton]}
                  >
                    <img src={photo.imageUrl} alt="" loading="lazy" decoding="async" width={photo.width} height={photo.height} />
                  </Box>
                  <Box sx={[collectionPhotoStyles.tileBody, compact && collectionPhotoStyles.tileBodyCompact]}>
                    {!compact && <MonoLabel size={11} tracking="tight" tone="accent">{kindLabel(photo.kind)}</MonoLabel>}
                    <Box
                      component="h2"
                      title={compact ? photo.cardName : undefined}
                      sx={[collectionPhotoStyles.tileName, compact && collectionPhotoStyles.tileNameCompact]}
                    >
                      {photo.cardName}
                    </Box>
                    {!compact && photo.artistName && <Box component="p" sx={collectionPhotoStyles.tileMeta}>{photo.artistName}</Box>}
                    {!compact && credit && <Box component="p" sx={collectionPhotoStyles.tileMeta}>{credit}</Box>}
                    {/* In compact tiles, Report is in the larger view. */}
                    {!compact && <Box sx={styles.tileFooter}>
                      <Box
                        component="button"
                        type="button"
                        onClick={(e) => startReport({ photoId: photo.id, cardName: photo.cardName }, e.currentTarget)}
                        aria-label={`Report the photo of ${photo.cardName}`}
                        sx={styles.linkButton}
                      >
                        Report
                      </Box>
                    </Box>}
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}

        {data?.publicCollection?.hasMore && (
          <Box sx={styles.more}>
            <Box component="button" type="button" onClick={loadMore} disabled={loadingMore} sx={collectionPhotoStyles.secondaryButton}>
              {loadingMore ? "Loading…" : "Load more"}
            </Box>
          </Box>
        )}

        <Box sx={styles.footer}>
          <span>Photos are approved by an admin before they appear here.</span>
        </Box>
      </Box>

      <PhotoViewer
        photos={photos}
        index={viewing}
        onIndexChange={setViewing}
        onClose={closeViewer}
        onReport={(photo) => {
          const tile = tiles.current.get(photo.id) ?? null;
          setViewing(null);
          startReport({ photoId: photo.id, cardName: photo.cardName }, tile);
        }}
      />
      <ReportDialog
        username={collection.username}
        target={reporting}
        onClose={() => {
          setReporting(null);
          const back = reportReturn.current;
          reportReturn.current = null;
          if (back) requestAnimationFrame(() => back.focus());
        }}
      />
    </Box>
  );
};

export default PublicCollection;
