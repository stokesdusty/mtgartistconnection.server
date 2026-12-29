import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Box } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { DotsSixVertical, Plus } from "@phosphor-icons/react";
import {
  Announcements,
  closestCenter,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { DELETE_COLLECTION_PHOTO, MOVE_PHOTOS_TO_FOLDER, REORDER_COLLECTION_PHOTOS } from "../graphql/mutations";
import { GET_MY_PHOTO_FOLDERS } from "../graphql/queries";
import PhotoImage from "./PhotoImage";
import FolderBar, { FolderFilter } from "./FolderBar";
import PhotoSizeToggle, { usePhotoSize } from "./PhotoSizeToggle";
import { CollectionPhoto, kindLabel, PhotoFolder, reorderWithin, STATUS_LABELS } from "../../utils/collectionPhotos";
import { collectionPhotoStyles as styles, photoStatusTone } from "../../styles/collection-photo-styles";
import { settingsStyles } from "../../styles/settings-styles";
import { apiErrorMessage } from "../../utils/apiErrors";

/**
 * The "Your photos" section on Your collection: folders, the order photos are shown in
 * (here and on the public page) and large or compact tiles. `photos` comes from a no-cache
 * query (signed links expire after 10 minutes); `reload` fetches fresh links, at most once at
 * a time however many images fail together. Moves and reorders show at once and are saved
 * one after another; if one fails, the list is reloaded from the server.
 */
const YourPhotos = ({
  photos,
  loading,
  failed,
  reload,
}: {
  photos: CollectionPhoto[];
  loading: boolean;
  failed: boolean;
  reload: () => Promise<unknown>;
}) => {
  const [items, setItems] = useState(photos);
  const [filter, setFilter] = useState<FolderFilter>("all");
  const [size, setSize] = usePhotoSize();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [deletePhoto] = useMutation(DELETE_COLLECTION_PHOTO, { fetchPolicy: "no-cache" });
  const [movePhotos] = useMutation(MOVE_PHOTOS_TO_FOLDER, { fetchPolicy: "no-cache" });
  const [reorderPhotos] = useMutation(REORDER_COLLECTION_PHOTOS, { fetchPolicy: "no-cache" });
  const foldersQuery = useQuery(GET_MY_PHOTO_FOLDERS, { fetchPolicy: "cache-and-network" });
  const folders: PhotoFolder[] = useMemo(() => foldersQuery.data?.myPhotoFolders ?? [], [foldersQuery.data]);
  const inFlight = useRef<Promise<unknown> | null>(null);
  const saves = useRef<Promise<unknown>>(Promise.resolve());
  const compact = size === "compact";

  useEffect(() => setItems(photos), [photos]);

  const reloadOnce = useCallback(() => {
    if (!inFlight.current) {
      inFlight.current = reload().finally(() => { inFlight.current = null; });
    }
    return inFlight.current;
  }, [reload]);

  /** Saves after any earlier save; on failure, says so and shows what the server has. */
  const save = (run: () => Promise<{ data?: any }>, field: string, failure: string) => {
    saves.current = saves.current.then(async () => {
      try {
        const { data } = await run();
        if (data?.[field]?.success === false) throw new Error(data[field].message);
      } catch (err) {
        setError(apiErrorMessage(err, failure));
        await reloadOnce();
      }
    });
  };

  // A folder that's been deleted (in another tab, say) shows everything.
  const active: FolderFilter = filter === "all" || filter === "none" || folders.some((f) => f.id === filter) ? filter : "all";
  const knownFolder = (id: string | null) => (id && folders.some((f) => f.id === id) ? id : null);
  const shown = items.filter((p) =>
    active === "all" ? true : active === "none" ? !knownFolder(p.folderId) : p.folderId === active,
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active: dragged, over }: DragEndEvent) => {
    if (!over || dragged.id === over.id) return;
    const shownIds = shown.map((p) => p.id);
    const from = shownIds.indexOf(String(dragged.id));
    const to = shownIds.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    const ids = reorderWithin(items.map((p) => p.id), shownIds, from, to);
    const byId = new Map(items.map((p) => [p.id, p]));
    setError("");
    setItems(ids.map((id) => byId.get(id)!));
    save(() => reorderPhotos({ variables: { ids } }), "reorderCollectionPhotos", "Couldn't save the new order. Try again.");
  };

  const moveTo = (photo: CollectionPhoto, folderId: string | null) => {
    setError("");
    setItems((list) => list.map((p) => (p.id === photo.id ? { ...p, folderId } : p)));
    save(() => movePhotos({ variables: { ids: [photo.id], folderId } }), "movePhotosToFolder", "Couldn't move that photo. Try again.");
  };

  const folderDeleted = (id: string) =>
    setItems((list) => list.map((p) => (p.folderId === id ? { ...p, folderId: null } : p)));

  const remove = async (photo: CollectionPhoto) => {
    const extra = photo.status === "approved" ? " It will also come off public pages." : "";
    if (!window.confirm(`Delete your photo of ${photo.cardName}?${extra} This can't be undone.`)) return;
    setError("");
    setDeleting(photo.id);
    try {
      const { data } = await deletePhoto({ variables: { id: photo.id } });
      if (data?.deleteCollectionPhoto?.success === false) throw new Error(data.deleteCollectionPhoto.message);
      await reloadOnce();
    } catch (err: any) {
      setError(apiErrorMessage(err, "Couldn't delete that photo. Try again."));
    } finally {
      setDeleting(null);
    }
  };

  const nameOf = (id: string | number) => items.find((p) => p.id === id)?.cardName ?? "the photo";
  const placeOf = (id: string | number) => `${shown.findIndex((p) => p.id === id) + 1} of ${shown.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active: a }) => `Picked up ${nameOf(a.id)}. It's at ${placeOf(a.id)}.`,
    onDragOver: ({ active: a, over }) => (over ? `${nameOf(a.id)} would move to ${placeOf(over.id)}.` : `${nameOf(a.id)} isn't over a place.`),
    onDragEnd: ({ active: a, over }) => (over ? `${nameOf(a.id)} moved to ${placeOf(over.id)}.` : `${nameOf(a.id)} put back.`),
    onDragCancel: ({ active: a }) => `Moving ${nameOf(a.id)} cancelled. It's back where it was.`,
  };

  return (
    <Box component="section" aria-labelledby="your-photos" sx={styles.section}>
      <Box sx={styles.sectionHeader}>
        <Box component="h2" id="your-photos" sx={styles.sectionTitle}>Your photos</Box>
        <Box component={RouterLink} to="/yourcards/photos/new" sx={styles.addButton}>
          <Plus size={16} weight="bold" aria-hidden /> Add a photo
        </Box>
      </Box>
      <Box component="p" sx={styles.sectionIntro}>
        Signed cards, alters and painted artist proofs. An admin approves each one before anyone else can see it.
        {items.length > 1 && " Drag a photo by its handle to change the order. Your public page uses the same order."}
      </Box>

      {items.length > 0 && (
        <Box sx={styles.toolbar}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <FolderBar folders={folders} photos={items} filter={active} onFilter={setFilter} onDeleted={folderDeleted} />
          </Box>
          <PhotoSizeToggle value={size} onChange={setSize} />
        </Box>
      )}

      {error && <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError]}>{error}</Box>}

      {failed && photos.length === 0 ? (
        <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError]}>
          Couldn't load your photos.{" "}
          <Box component="button" type="button" onClick={() => reloadOnce()} sx={[styles.secondaryButton, { minHeight: 32, ml: "6px" }]}>
            Try again
          </Box>
        </Box>
      ) : loading && photos.length === 0 ? (
        <Box role="status" sx={styles.sectionIntro}>Loading your photos…</Box>
      ) : items.length === 0 ? (
        <Box component="p" sx={styles.sectionIntro}>You haven't added any photos yet.</Box>
      ) : shown.length === 0 ? (
        <Box component="p" sx={styles.sectionIntro}>
          {active === "none"
            ? "Every photo is in a folder."
            : "No photos in this folder yet. Use the Folder menu on a photo to move it here."}
        </Box>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{
            announcements,
            screenReaderInstructions: {
              draggable: "To move a photo, press space or enter. Use the arrow keys to move it, space or enter to drop it, or escape to cancel.",
            },
          }}
        >
          <SortableContext items={shown.map((p) => p.id)} strategy={rectSortingStrategy}>
            <Box component="ul" aria-label="Your photos" sx={[styles.grid, compact && styles.gridCompact]}>
              {shown.map((photo) => (
                <PhotoTile
                  key={photo.id}
                  photo={photo}
                  folders={folders}
                  folderId={knownFolder(photo.folderId)}
                  compact={compact}
                  canDrag={shown.length > 1}
                  deleting={deleting === photo.id}
                  onMove={(folderId) => moveTo(photo, folderId)}
                  onDelete={() => remove(photo)}
                  onExpired={reloadOnce}
                />
              ))}
            </Box>
          </SortableContext>
        </DndContext>
      )}
    </Box>
  );
};

const PhotoTile = ({
  photo,
  folders,
  folderId,
  compact,
  canDrag,
  deleting,
  onMove,
  onDelete,
  onExpired,
}: {
  photo: CollectionPhoto;
  folders: PhotoFolder[];
  folderId: string | null;
  compact: boolean;
  canDrag: boolean;
  deleting: boolean;
  onMove: (folderId: string | null) => void;
  onDelete: () => void;
  onExpired: () => Promise<unknown>;
}) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id });

  return (
    <Box
      component="li"
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      sx={[styles.tile, styles.sortableTile, isDragging && styles.dragging]}
    >
      {canDrag && (
        <Box
          component="button"
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Move your photo of ${photo.cardName}`}
          sx={[styles.dragHandle, compact && styles.dragHandleCompact]}
        >
          <DotsSixVertical size={compact ? 16 : 18} weight="bold" aria-hidden />
        </Box>
      )}
      <Box sx={styles.tileImage}>
        <PhotoImage src={photo.imageUrl} alt={`${kindLabel(photo.kind)}: ${photo.cardName}`} onExpired={onExpired} />
      </Box>
      <Box sx={[styles.tileBody, compact && styles.tileBodyCompact]}>
        <Box component="span" sx={[styles.badge, photoStatusTone[photo.status]]}>
          {STATUS_LABELS[photo.status]}
        </Box>
        <Box component="h3" title={compact ? photo.cardName : undefined} sx={[styles.tileName, compact && styles.tileNameCompact]}>
          {photo.cardName}
        </Box>
        {!compact && <Box component="p" sx={styles.tileMeta}>{kindLabel(photo.kind)}</Box>}
        {photo.status === "rejected" && photo.rejectionReason && (
          <Box component="p" sx={styles.reason}><strong>Why:</strong> {photo.rejectionReason}</Box>
        )}
        {folders.length > 0 && (
          <Box
            component="select"
            value={folderId ?? ""}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => onMove(e.target.value || null)}
            aria-label={`Folder for your photo of ${photo.cardName}`}
            sx={[styles.folderSelect, { mt: compact ? "2px" : "4px" }]}
          >
            <option value="">No folder</option>
            {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </Box>
        )}
        <Box sx={[styles.tileActions, compact && styles.tileActionsCompact]}>
          <Box
            component={RouterLink}
            to={`/yourcards/photos/${photo.id}`}
            aria-label={`Edit your photo of ${photo.cardName}`}
            sx={styles.secondaryButton}
          >
            Edit
          </Box>
          <Box
            component="button"
            type="button"
            disabled={deleting}
            onClick={onDelete}
            aria-label={`Delete your photo of ${photo.cardName}`}
            sx={[styles.secondaryButton, styles.dangerButton]}
          >
            {deleting ? "Deleting…" : "Delete"}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default YourPhotos;
