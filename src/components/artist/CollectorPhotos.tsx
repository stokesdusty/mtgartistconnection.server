import { useQuery } from "@apollo/client";
import { Box } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { GET_ARTIST_COLLECTION_PHOTOS } from "../graphql/queries";
import MonoLabel from "../shared/MonoLabel";
import { kindLabel, PhotoKind } from "../../utils/collectionPhotos";
import { ARTIST_PAGE_PHOTOS, collectionPath, creditLine } from "../../utils/publicCollections";
import { publicCollectionStyles as styles } from "../../styles/public-collection-styles";
import { collectionPhotoStyles } from "../../styles/collection-photo-styles";

interface CollectorPhoto {
  id: string;
  kind: PhotoKind;
  cardName: string;
  creditName: string | null;
  signedAt: string | null;
  imageUrl: string;
  width: number;
  height: number;
  username: string;
}

/**
 * "From collectors": approved photos of this artist's cards from members whose collections
 * are public (SOCIAL_FEATURES.md, Part 3). Kept apart from the artist's own signature
 * examples, and hidden entirely when there are none (or they can't be loaded).
 */
const CollectorPhotos = ({ artistId, artistName }: { artistId: string; artistName: string }) => {
  const { data } = useQuery(GET_ARTIST_COLLECTION_PHOTOS, {
    variables: { artistId, limit: ARTIST_PAGE_PHOTOS },
    skip: !artistId,
  });
  const photos: CollectorPhoto[] = data?.artistCollectionPhotos ?? [];
  if (photos.length === 0) return null;

  return (
    <Box component="section" aria-labelledby="artist-collectors-label" data-section="collector-photos" sx={styles.collectors}>
      <MonoLabel component="h2" id="artist-collectors-label">From collectors</MonoLabel>
      <Box component="p" sx={styles.collectorsIntro}>
        {artistName}'s cards in members' collections. These are collectors' own photos, not examples from the artist.
      </Box>
      <Box component="ul" sx={styles.collectorsGrid}>
        {photos.map((photo) => {
          const credit = creditLine(photo);
          return (
            <Box component="li" key={photo.id} sx={collectionPhotoStyles.tile}>
              <Box sx={collectionPhotoStyles.tileImage}>
                <img
                  src={photo.imageUrl}
                  alt={`${kindLabel(photo.kind)}: ${photo.cardName}, from ${photo.username}'s collection`}
                  loading="lazy"
                  decoding="async"
                  width={photo.width}
                  height={photo.height}
                />
              </Box>
              <Box sx={collectionPhotoStyles.tileBody}>
                <MonoLabel size={11} tracking="tight" tone="accent">{kindLabel(photo.kind)}</MonoLabel>
                <Box component="h3" sx={collectionPhotoStyles.tileName}>{photo.cardName}</Box>
                {credit && <Box component="p" sx={collectionPhotoStyles.tileMeta}>{credit}</Box>}
                <Box
                  component={RouterLink}
                  to={collectionPath(photo.username)}
                  aria-label={`${photo.username}'s collection`}
                  sx={[styles.collectorLink, { mt: "auto" }]}
                >
                  {photo.username}'s collection
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

export default CollectorPhotos;
