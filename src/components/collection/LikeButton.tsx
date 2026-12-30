import { Box } from "@mui/material";
import { Heart } from "@phosphor-icons/react";
import { countLabel } from "../../utils/collectionSocial";
import { publicCollectionStyles as styles } from "../../styles/public-collection-styles";

/** A like toggle with its count. `what` names the thing for screen readers ("this photo"). */
const LikeButton = ({
  liked,
  count,
  what,
  onClick,
  small = false,
  disabled = false,
}: {
  liked: boolean;
  count: number;
  what: string;
  onClick: () => void;
  small?: boolean;
  disabled?: boolean;
}) => (
  <Box
    component="button"
    type="button"
    aria-pressed={liked}
    aria-label={`Like ${what}, ${countLabel(count, "like")}`}
    onClick={onClick}
    disabled={disabled}
    sx={[styles.likeButton, small && styles.likeButtonSmall, liked && styles.likeButtonOn]}
  >
    <Heart size={small ? 14 : 16} weight={liked ? "fill" : "regular"} aria-hidden />
    <span aria-hidden>{small ? count : countLabel(count, "like")}</span>
  </Box>
);

export default LikeButton;
