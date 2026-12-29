import { useEffect, useState } from "react";
import axios from "axios";
import { Autocomplete, Box, TextField } from "@mui/material";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { printingImage, printingLabel, ScryfallPrinting } from "../../utils/collectionPhotos";
import { settingsStyles } from "../../styles/settings-styles";
import { collectionPhotoStyles as styles, pickerPaper } from "../../styles/collection-photo-styles";

const SCRYFALL = "https://api.scryfall.com";
const MIN_SEARCH = 2;
const MAX_PRINTING_PAGES = 3;
const STORED = "stored";

/** Every printing of a card by exact name, newest first. */
export async function fetchPrintings(name: string): Promise<ScryfallPrinting[]> {
  const q = encodeURIComponent(`!"${name}" include:extras`);
  let url: string | undefined = `${SCRYFALL}/cards/search?q=${q}&unique=prints&order=released&dir=desc`;
  const printings: ScryfallPrinting[] = [];
  for (let page = 0; url && page < MAX_PRINTING_PAGES; page++) {
    const { data }: { data: { data: ScryfallPrinting[]; has_more?: boolean; next_page?: string } } = await axios.get(url);
    printings.push(...data.data);
    url = data.has_more ? data.next_page : undefined;
  }
  return printings;
}

type Printing = Pick<ScryfallPrinting, "id" | "name" | "set" | "collector_number" | "artist">;

/**
 * Pick a card from Scryfall: the name first (searched once typing pauses), then the exact
 * printing. Changing the name clears the printing until a new one is chosen.
 */
const CardPicker = ({
  printing,
  onChange,
  invalid,
}: {
  printing: Printing | null;
  onChange: (printing: ScryfallPrinting | null) => void;
  invalid?: boolean;
}) => {
  const [input, setInput] = useState(printing?.name ?? "");
  const [name, setName] = useState<string | null>(printing?.name ?? null);
  const [names, setNames] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [printings, setPrintings] = useState<ScryfallPrinting[] | null>(null);
  const [printingsError, setPrintingsError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const query = useDebouncedValue(input.trim(), 300);

  // Name suggestions, once typing pauses.
  useEffect(() => {
    if (query.length < MIN_SEARCH || query === name) {
      setNames([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    setSearchError(false);
    axios
      // include_extras adds tokens, emblems and art cards to the suggestions.
      .get(`${SCRYFALL}/cards/autocomplete?q=${encodeURIComponent(query)}&include_extras=true`)
      .then(({ data }) => { if (!cancelled) setNames(data?.data ?? []); })
      .catch(() => { if (!cancelled) { setNames([]); setSearchError(true); } })
      .finally(() => { if (!cancelled) setSearching(false); });
    return () => { cancelled = true; };
  }, [query, name]);

  // Printings of the chosen name.
  useEffect(() => {
    setPrintings(null);
    setPrintingsError(false);
    if (!name) return;
    let cancelled = false;
    fetchPrintings(name)
      .then((found) => {
        if (cancelled) return;
        setPrintings(found);
        if (found.length === 1 && found[0].id !== printing?.id) onChange(found[0]);
      })
      .catch(() => { if (!cancelled) setPrintingsError(true); });
    return () => { cancelled = true; };
    // Only when the name changes; the current printing is read, not watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, attempt]);

  const chooseName = (next: string | null) => {
    setName(next);
    if (next !== printing?.name) onChange(null);
  };

  const current = printing?.id ? printings?.find((p) => p.id === printing.id) ?? null : null;
  // An edited photo's saved printing may not be in Scryfall's list (or the list hasn't
  // loaded): keep it as its own choice rather than showing a different printing.
  const options = printings ?? [];
  const storedValue = printing?.id || STORED;
  const showStored = !!printing && !current;
  const storedLabel = printing
    ? [printing.set && `${printing.set.toUpperCase()} #${printing.collector_number}`, printing.artist].filter(Boolean).join(" · ") || "Saved printing"
    : "";
  const thumb = current ? printingImage(current) : null;
  const noOptionsText = input.trim().length < MIN_SEARCH
    ? "Type at least 2 letters"
    : searchError ? "Couldn't search cards. Check your connection and try again." : "No cards found";

  return (
    <Box>
      <Autocomplete
        id="photo-card"
        options={names}
        value={name}
        inputValue={input}
        onInputChange={(_e, value, reason) => {
          setInput(value);
          // Typing over a chosen name means looking for a different card.
          if (reason === "input" && name && value !== name) chooseName(null);
        }}
        onChange={(_e, value) => chooseName(value)}
        filterOptions={(x) => x}
        loading={searching}
        loadingText="Searching…"
        noOptionsText={noOptionsText}
        autoHighlight
        componentsProps={{ paper: { sx: pickerPaper } }}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder="Start typing a card or token name"
            error={invalid && !name}
            sx={settingsStyles.input}
          />
        )}
      />

      {name && (
        <Box sx={{ mt: "14px" }}>
          <Box component="label" htmlFor="photo-printing" sx={styles.fieldLabel}>Printing</Box>
          {printingsError ? (
            <Box role="alert" sx={styles.hint}>
              Couldn't load the printings of {name}.{" "}
              <Box component="button" type="button" onClick={() => setAttempt((n) => n + 1)} sx={[styles.secondaryButton, { minHeight: 32, ml: "6px" }]}>
                Try again
              </Box>
            </Box>
          ) : (
            <TextField
              select
              fullWidth
              id="photo-printing"
              SelectProps={{ native: true }}
              value={printing ? (current ? current.id : storedValue) : ""}
              disabled={!printings && !showStored}
              error={invalid && !printing}
              onChange={(e) => {
                if (showStored && e.target.value === storedValue) return;
                onChange(options.find((p) => p.id === e.target.value) ?? null);
              }}
              sx={[settingsStyles.input, styles.select]}
            >
              {!printing && <option value="">{printings ? "Choose the printing" : "Loading printings…"}</option>}
              {showStored && <option value={storedValue}>{storedLabel} (saved)</option>}
              {options.map((p) => <option key={p.id} value={p.id}>{printingLabel(p)}</option>)}
            </TextField>
          )}
        </Box>
      )}

      {printing && (
        <Box sx={styles.printingRow}>
          {thumb && <Box component="img" src={thumb} alt="" sx={styles.printingThumb} />}
          <Box component="p" sx={styles.artistLine}>
            {printing.artist ? <>Artist: <strong>{printing.artist}</strong></> : "Scryfall doesn't list an artist for this printing."}
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default CardPicker;
