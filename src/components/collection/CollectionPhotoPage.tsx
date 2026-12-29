import { Box } from "@mui/material";
import { useQuery } from "@apollo/client";
import { useSelector } from "react-redux";
import { Link as RouterLink, Navigate, useLocation, useParams } from "react-router-dom";
import { ArrowLeft } from "@phosphor-icons/react";
import { RootState } from "../../store/store";
import { GET_MY_COLLECTION_PHOTOS } from "../graphql/queries";
import { usePageTitle } from "../../hooks/usePageTitle";
import MonoLabel from "../shared/MonoLabel";
import PhotoForm from "./PhotoForm";
import { CollectionPhoto } from "../../utils/collectionPhotos";
import { settingsStyles } from "../../styles/settings-styles";
import { yourCardsStyles } from "../../styles/your-cards-styles";
import { collectionPhotoStyles as styles } from "../../styles/collection-photo-styles";

/** /yourcards/photos/new and /yourcards/photos/:photoId. Signed-out visitors go to sign in, as on Settings. */
const CollectionPhotoPage = () => {
  const { photoId } = useParams();
  const location = useLocation();
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  usePageTitle(photoId ? "Edit photo" : "Add a photo");

  if (!isLoggedIn) {
    return <Navigate to={`/auth?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  return (
    <Box sx={settingsStyles.page}>
      <Box sx={settingsStyles.inner}>
        <Box component={RouterLink} to="/yourcards?tab=photos" sx={styles.backLink}>
          <ArrowLeft size={16} aria-hidden /> Your collection
        </Box>
        <MonoLabel tone="accent" size={12} tracking="wide" sx={settingsStyles.eyebrow}>
          Your photos
        </MonoLabel>
        <Box component="h1" sx={settingsStyles.title}>
          {photoId ? "Edit photo" : "Add a photo"}
        </Box>
        {photoId ? <EditPhoto id={photoId} /> : <PhotoForm />}
      </Box>
    </Box>
  );
};

function EditPhoto({ id }: { id: string }) {
  // Signed image links expire, so photos are never cached.
  const { data, error, refetch } = useQuery(GET_MY_COLLECTION_PHOTOS, { fetchPolicy: "no-cache" });

  if (error && !data) {
    return <Box role="alert" sx={yourCardsStyles.statusPanel}>Couldn't load your photo. Reload the page to try again.</Box>;
  }
  if (!data) {
    return <Box role="status" sx={yourCardsStyles.statusPanel}>Loading your photo…</Box>;
  }
  const photo: CollectionPhoto | undefined = data.myCollectionPhotos.find((p: CollectionPhoto) => p.id === id);
  if (!photo) {
    return (
      <Box sx={yourCardsStyles.statusPanel}>
        That photo couldn't be found. It may have been deleted.{" "}
        <Box component={RouterLink} to="/yourcards?tab=photos" sx={{ color: "inherit", fontWeight: 600 }}>Back to your photos</Box>
      </Box>
    );
  }
  return <PhotoForm photo={photo} onReloadImage={() => refetch()} />;
}

export default CollectionPhotoPage;
