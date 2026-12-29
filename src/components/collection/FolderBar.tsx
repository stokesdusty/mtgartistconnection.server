import { FormEvent, useState } from "react";
import { useMutation } from "@apollo/client";
import { Box, Button, TextField } from "@mui/material";
import { FolderPlus, PencilSimple, Trash } from "@phosphor-icons/react";
import FilterChip from "../shared/FilterChip";
import { CREATE_PHOTO_FOLDER, DELETE_PHOTO_FOLDER, RENAME_PHOTO_FOLDER } from "../graphql/mutations";
import { GET_MY_PHOTO_FOLDERS } from "../graphql/queries";
import { CollectionPhoto, MAX_FOLDER_NAME_LENGTH, MAX_PHOTO_FOLDERS, PhotoFolder } from "../../utils/collectionPhotos";
import { collectionPhotoStyles as styles } from "../../styles/collection-photo-styles";
import { settingsStyles } from "../../styles/settings-styles";
import { vault } from "../../styles/design-tokens";
import { apiErrorMessage } from "../../utils/apiErrors";

/** What Your photos shows: everything, photos in no folder, or one folder's id. */
export type FolderFilter = "all" | "none" | string;

const inputSx = [
  settingsStyles.input,
  { "& .MuiInputLabel-root": { color: vault.muted }, "& .MuiInputLabel-root.Mui-focused": { color: vault.accentText } },
];

/** Checks a folder name as the API does, apart from contact details. */
export function folderNameError(name: string, folders: PhotoFolder[], exceptId?: string): string | null {
  const clean = name.replace(/\s+/g, " ").trim();
  if (!clean) return "Give the folder a name.";
  if (clean.length > MAX_FOLDER_NAME_LENGTH) return `Keep folder names to ${MAX_FOLDER_NAME_LENGTH} characters.`;
  if (folders.some((f) => f.id !== exceptId && f.name.toLowerCase() === clean.toLowerCase())) {
    return `You already have a folder called "${clean}".`;
  }
  return null;
}

/**
 * The folder chips above Your photos, with making, renaming and deleting folders. Deleting
 * one keeps its photos, outside any folder.
 */
const FolderBar = ({
  folders,
  photos,
  filter,
  onFilter,
  onDeleted,
}: {
  folders: PhotoFolder[];
  photos: CollectionPhoto[];
  filter: FolderFilter;
  onFilter: (filter: FolderFilter) => void;
  onDeleted: (id: string) => void;
}) => {
  const [mode, setMode] = useState<"new" | "rename" | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refetch = { refetchQueries: [{ query: GET_MY_PHOTO_FOLDERS }], awaitRefetchQueries: true };
  const [createFolder] = useMutation(CREATE_PHOTO_FOLDER, refetch);
  const [renameFolder] = useMutation(RENAME_PHOTO_FOLDER, refetch);
  const [deleteFolder] = useMutation(DELETE_PHOTO_FOLDER, refetch);

  const current = folders.find((f) => f.id === filter) ?? null;
  const inFolder = (id: string | null) => photos.filter((p) => (p.folderId ?? null) === id).length;
  const full = folders.length >= MAX_PHOTO_FOLDERS;

  const open = (next: "new" | "rename") => {
    setMode(next);
    setName(next === "rename" && current ? current.name : "");
    setError("");
  };
  const close = () => {
    setMode(null);
    setError("");
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const exceptId = mode === "rename" ? current?.id : undefined;
    const problem = folderNameError(name, folders, exceptId);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "rename" && current) {
        await renameFolder({ variables: { id: current.id, name } });
      } else {
        const { data } = await createFolder({ variables: { name } });
        onFilter(data.createPhotoFolder.id);
      }
      setMode(null);
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't save the folder. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!current) return;
    const count = inFolder(current.id);
    const kept = count === 0 ? "" : ` The ${count === 1 ? "photo" : `${count} photos`} in it will stay in your collection, outside any folder.`;
    if (!window.confirm(`Delete the folder "${current.name}"?${kept}`)) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await deleteFolder({ variables: { id: current.id } });
      if (data?.deletePhotoFolder?.success === false) throw new Error(data.deletePhotoFolder.message);
      onDeleted(current.id);
      onFilter("all");
      setMode(null);
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't delete the folder. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Box role="group" aria-label="Show photos in" sx={styles.folderChips}>
        <FilterChip active={filter === "all"} count={photos.length} onClick={() => onFilter("all")}>All photos</FilterChip>
        {folders.map((folder) => (
          <FilterChip key={folder.id} active={filter === folder.id} count={inFolder(folder.id)} onClick={() => onFilter(folder.id)}>
            {folder.name}
          </FilterChip>
        ))}
        {folders.length > 0 && (
          <FilterChip active={filter === "none"} count={inFolder(null)} onClick={() => onFilter("none")}>Not in a folder</FilterChip>
        )}
        <Box
          component="button"
          type="button"
          onClick={() => open("new")}
          disabled={full || busy}
          title={full ? `You can have up to ${MAX_PHOTO_FOLDERS} folders.` : undefined}
          sx={styles.linkButton}
        >
          <FolderPlus size={16} aria-hidden /> New folder
        </Box>
      </Box>

      {current && mode !== "rename" && (
        <Box sx={[styles.folderActions, { mt: "12px", mb: 0 }]}>
          <Box component="button" type="button" onClick={() => open("rename")} disabled={busy} sx={styles.linkButton}>
            <PencilSimple size={15} aria-hidden /> Rename folder
          </Box>
          <Box component="button" type="button" onClick={remove} disabled={busy} sx={[styles.linkButton, styles.dangerButton]}>
            <Trash size={15} aria-hidden /> Delete folder
          </Box>
        </Box>
      )}

      {mode && (
        <Box component="form" onSubmit={save} noValidate sx={[styles.folderForm, { mt: "12px", mb: 0 }]}>
          <TextField
            size="small"
            autoFocus
            label={mode === "new" ? "New folder name" : "Folder name"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            inputProps={{ maxLength: MAX_FOLDER_NAME_LENGTH }}
            helperText="Folder names show on your public page."
            sx={inputSx}
          />
          <Button type="submit" disabled={busy} sx={settingsStyles.button}>
            {mode === "new" ? "Create folder" : "Save name"}
          </Button>
          <Box component="button" type="button" onClick={close} sx={styles.secondaryButton}>Cancel</Box>
        </Box>
      )}

      {error && <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError, { mt: "12px" }]}>{error}</Box>}
    </>
  );
};

export default FolderBar;
