import { KeyboardEvent, useRef, useState } from "react";
import EmptyState from "../shared/EmptyState";
import { Box, Theme } from "@mui/material";
import { SystemStyleObject } from "@mui/system";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowRight, CaretDown, CaretUp } from "@phosphor-icons/react";
import { RootState } from "../../store/store";
import { useQuery } from "@apollo/client";
import { GET_MY_CARD_COLLECTION, GET_MY_COLLECTION_PHOTOS } from "../graphql/queries";
import { usePageTitle } from "../../hooks/usePageTitle";
import { yourCardsStyles as styles } from "../../styles/your-cards-styles";
import MonoLabel from "../shared/MonoLabel";
import { YourCardsSkeleton } from "../shared/Skeletons";
import WishlistShop from "./WishlistShop";
import YourPhotos from "../collection/YourPhotos";
import PublicCollectionPanel from "../collection/PublicCollectionPanel";

interface CollectionItem {
  id: string;
  scryfallId: string;
  cardName: string;
  artistName: string;
  set: string;
  collectorNumber: string;
  signedNonfoil: boolean;
  signedFoil: boolean;
  wishlistSigned: boolean;
  artistProof: boolean;
  artistProofFoil: boolean;
}

interface ArtistSummary {
  name: string;
  proofs: number;
  signed: number;
  wishlist: number;
}

type SortKey = "name" | "proofs" | "signed" | "wishlist";
type SortDir = "asc" | "desc";

const byName = (a: ArtistSummary, b: ArtistSummary) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

function sortArtists(artists: ArtistSummary[], key: SortKey, dir: SortDir): ArtistSummary[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...artists].sort((a, b) => {
    if (key === "name") return sign * byName(a, b);
    // Ties fall back to name so equal counts stay alphabetical
    return sign * (a[key] - b[key]) || byName(a, b);
  });
}

function buildArtistSummaries(items: CollectionItem[]): ArtistSummary[] {
  const map = new Map<string, ArtistSummary>();
  for (const item of items) {
    const name = item.artistName || "Unknown Artist";
    if (!map.has(name)) map.set(name, { name, proofs: 0, signed: 0, wishlist: 0 });
    const entry = map.get(name)!;
    if (item.artistProof || item.artistProofFoil) entry.proofs++;
    if (item.signedNonfoil || item.signedFoil) entry.signed++;
    if (item.wishlistSigned) entry.wishlist++;
  }
  return Array.from(map.values());
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

const Count = ({ n }: { n: number }) => (
  <Box component="span" sx={[styles.count, n > 0 ? styles.countActive : {}]}>
    {n > 0 ? n : "—"}
  </Box>
);

const SortHeader = ({
  label,
  column,
  sortKey,
  sortDir,
  onSort,
  sx,
}: {
  label: string;
  column: SortKey;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (column: SortKey) => void;
  sx?: SystemStyleObject<Theme>;
}) => {
  const active = sortKey === column;
  const Caret = sortDir === "asc" ? CaretUp : CaretDown;
  return (
    <Box
      role="columnheader"
      aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
      sx={sx}
    >
      <Box component="button" type="button" onClick={() => onSort(column)} sx={styles.sortButton}>
        <MonoLabel tracking="tight" tone={active ? "accent" : "faint"}>{label}</MonoLabel>
        <Box component="span" sx={[styles.sortCaret, active ? {} : { visibility: "hidden" }]} aria-hidden>
          <Caret size={10} weight="bold" />
        </Box>
      </Box>
    </Box>
  );
};

// The page is long, so its parts sit behind tabs. The open tab is in the
// address (?tab=photos) so a link, or the back button, can land on it.
export type CollectionTab = "cards" | "wishlist" | "photos" | "public";
const TABS: { id: CollectionTab; label: string }[] = [
  { id: "cards", label: "Cards" },
  { id: "wishlist", label: "Wishlist" },
  { id: "photos", label: "Photos" },
  { id: "public", label: "Public page" },
];
const isTab = (value: string | null): value is CollectionTab => TABS.some((t) => t.id === value);

const CollectionTabs = ({
  current,
  counts,
  onSelect,
}: {
  current: CollectionTab;
  counts: Partial<Record<CollectionTab, number>>;
  onSelect: (tab: CollectionTab) => void;
}) => {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  // Arrow keys, Home and End move between tabs, as in a standard tab list.
  const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.id === current);
    const next = {
      ArrowRight: (i + 1) % TABS.length,
      ArrowLeft: (i - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(TABS[next].id);
    refs.current[TABS[next].id]?.focus();
  };
  return (
    <Box role="tablist" aria-label="Your collection" onKeyDown={handleKey} sx={styles.tabs}>
      {TABS.map(({ id, label }) => {
        const selected = id === current;
        return (
          <Box
            key={id}
            component="button"
            type="button"
            role="tab"
            id={`collection-tab-${id}`}
            aria-selected={selected}
            aria-controls={`collection-panel-${id}`}
            tabIndex={selected ? 0 : -1}
            ref={(el: HTMLButtonElement | null) => { refs.current[id] = el; }}
            onClick={() => onSelect(id)}
            sx={[styles.tab, selected ? styles.tabSelected : {}]}
          >
            {label}
            {counts[id] !== undefined && (
              <Box component="span" sx={styles.tabCount}>{counts[id]}</Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
};

const YourCards = () => {
  usePageTitle("Your Collection");
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: CollectionTab = isTab(tabParam) ? tabParam : "cards";
  const selectTab = (next: CollectionTab) => {
    const params = new URLSearchParams(searchParams);
    if (next === "cards") params.delete("tab");
    else params.set("tab", next);
    setSearchParams(params, { replace: true });
  };
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const handleSort = (column: SortKey) => {
    if (column === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(column);
      // Counts are most useful biggest-first; names A→Z
      setSortDir(column === "name" ? "asc" : "desc");
    }
  };

  const { data, loading } = useQuery(GET_MY_CARD_COLLECTION, {
    skip: !isLoggedIn,
    fetchPolicy: 'network-only',
  });
  // Signed photo links expire after 10 minutes, so photos are never cached.
  const photos = useQuery(GET_MY_COLLECTION_PHOTOS, {
    skip: !isLoggedIn,
    fetchPolicy: 'no-cache',
  });

  if (!isLoggedIn) {
    return (
      <Box sx={styles.page}>
        <Box sx={styles.inner}>
          <Box role="alert" sx={styles.statusPanel}>
            Error: You must be logged in to access this page
          </Box>
        </Box>
      </Box>
    );
  }

  if (loading) {
    return <YourCardsSkeleton />;
  }

  const items: CollectionItem[] = data?.myCardCollection ?? [];
  const artists = sortArtists(buildArtistSummaries(items), sortKey, sortDir);
  const totalProofs = artists.reduce((sum, a) => sum + a.proofs, 0);
  const totalSigned = artists.reduce((sum, a) => sum + a.signed, 0);
  const totalWishlist = artists.reduce((sum, a) => sum + a.wishlist, 0);
  const wishlistItems = items.filter((item) => item.wishlistSigned);
  const sortProps = { sortKey, sortDir, onSort: handleSort };
  const photoList = photos.data?.myCollectionPhotos ?? [];
  const counts = {
    cards: artists.length === 0 ? undefined : items.length,
    wishlist: wishlistItems.length,
    photos: photos.data ? photoList.length : undefined,
  };

  return (
    <Box sx={styles.page}>
      <Box sx={styles.inner}>
        <MonoLabel tone="accent" size={12} tracking="wide" sx={styles.eyebrow}>
          {artists.length} {artists.length === 1 ? 'artist' : 'artists'} · {items.length} {items.length === 1 ? 'card' : 'cards'}
        </MonoLabel>
        <Box component="h1" sx={styles.title}>
          Your collection
        </Box>

        <CollectionTabs current={tab} counts={counts} onSelect={selectTab} />

        <Box
          role="tabpanel"
          id={`collection-panel-${tab}`}
          aria-labelledby={`collection-tab-${tab}`}
          sx={styles.tabPanel}
        >
        {tab === "cards" && (artists.length === 0 ? (
          // People with photos but no tracked cards still see their photos below.
          <EmptyState
            headline="No cards tracked yet"
            body="Visit an artist's page and mark cards as signed, wishlisted, or artist proofs."
            action={{ label: 'Browse artists', href: '/' }}
            sx={{ mt: '8px' }}
          />
        ) : (
          <>
            <Box sx={styles.stats}>
              {[
                { n: totalSigned, label: 'Signed' },
                { n: totalWishlist, label: 'Wishlist' },
                { n: totalProofs, label: 'Artist proofs' },
              ].map(({ n, label }) => (
                <Box key={label} sx={styles.stat}>
                  <Box component="span" sx={styles.statValue}>{n}</Box>
                  <MonoLabel tracking="tight">{label}</MonoLabel>
                </Box>
              ))}
            </Box>

            <Box>
              <Box sx={styles.headerRow}>
                <SortHeader label="Artist" column="name" {...sortProps} />
                <SortHeader label="Proofs" column="proofs" {...sortProps} sx={styles.colLabel} />
                <SortHeader label="Signed" column="signed" {...sortProps} sx={styles.colLabel} />
                <SortHeader label="Wishlist" column="wishlist" {...sortProps} sx={styles.colLabel} />
                <Box sx={styles.arrowSpacer} />
              </Box>
              {artists.map((artist) => (
                <Box
                  key={artist.name}
                  component={RouterLink}
                  to={`/allcards/${artist.name.replace(/\./g, '')}`}
                  sx={styles.row}
                >
                  <Box sx={styles.artist}>
                    <Box component="span" sx={styles.avatar} aria-hidden>
                      {initials(artist.name)}
                    </Box>
                    <Box component="span" sx={styles.artistName}>{artist.name}</Box>
                  </Box>
                  <Box sx={{ display: 'grid' }}><Count n={artist.proofs} /></Box>
                  <Box sx={{ display: 'grid' }}><Count n={artist.signed} /></Box>
                  <Box sx={{ display: 'grid' }}><Count n={artist.wishlist} /></Box>
                  <Box className="your-cards-arrow" sx={styles.arrow} aria-hidden>
                    <ArrowRight size={16} />
                  </Box>
                </Box>
              ))}
            </Box>
          </>
        ))}

        {tab === "wishlist" && (wishlistItems.length > 0 ? (
          <WishlistShop items={wishlistItems} />
        ) : (
          <EmptyState
            headline="Your wishlist is empty"
            body="On an artist's page, mark the cards you'd like signed and they'll show up here."
            action={{ label: 'Browse artists', href: '/' }}
            sx={{ mt: '8px' }}
          />
        ))}

        {tab === "photos" && (
          <YourPhotos
            photos={photoList}
            loading={photos.loading}
            failed={!!photos.error}
            reload={() => photos.refetch()}
          />
        )}

        {tab === "public" && (
          <PublicCollectionPanel photos={photoList} reloadPhotos={() => photos.refetch()} />
        )}
        </Box>
      </Box>
    </Box>
  );
};

export default YourCards;
