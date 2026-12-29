import { Box, Menu, MenuItem } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { GET_SIGNINGEVENTS, GET_ARTISTSBYEVENTID, GET_ARTIST_NAMES, GET_EVENT_GOING_COUNT } from "../graphql/queries";
import { MEDIA_BASE_URL } from "../../config/media";
import { useQuery } from "@apollo/client";
import { ArrowLeft, ArrowUpRight, Bed, CaretDown, Calendar, CheckCircle, DownloadSimple, Ticket } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useAttendingEvents } from "../../hooks/useAttendingEvents";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { downloadICalFile, generateGoogleCalendarUrl, generateOutlookCalendarUrl } from "../../utils/calendarExport";
import { daysUntil, eventHotelStay, eventStatusLabel, formatDateRangeWithYear } from "../../utils/eventDates";
import { goingLabel } from "../../utils/goingLabel";
import { expediaHotelSearchUrl, trackAffiliateEvent } from "../../utils/affiliateLinks";
import { eventDetailStyles as styles } from "../../styles/event-detail-styles";
import MonoLabel from "../shared/MonoLabel";
import Slab from "../shared/Slab";
import { SkeletonBar } from "../shared/Skeletons";
import { LiveDot } from "../shared/GlowPill";
import EventShopSection from "./EventShopSection";
import SegmentedControl, { SegmentOption } from "../shared/SegmentedControl";
import EventAttendees from "./EventAttendees";

const backLink = (
  <Box sx={styles.backRow}>
    <Box component={RouterLink} to="/calendar" sx={styles.backLink}>
      <ArrowLeft size={14} aria-hidden />
      Signing calendar
    </Box>
  </Box>
);

type EventTab = 'artists' | 'cards' | 'attendees';

const tabFromParam = (param: string | null): EventTab =>
  param === 'cards' || param === 'attendees' ? param : 'artists';

const EventDetail = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const [calendarMenuAnchor, setCalendarMenuAnchor] = useState<null | HTMLElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  // "?tab=cards" and "?tab=attendees" open those tabs directly, so they can be linked to.
  const requestedTab = tabFromParam(searchParams.get('tab'));
  // The shop fetches from Scryfall, so it only mounts once opened; it then stays
  // mounted (hidden) so switching tabs keeps the chosen artist and loaded cards.
  const [shopOpened, setShopOpened] = useState(requestedTab === 'cards');

  const handleTabChange = (next: EventTab) => {
    if (next === 'cards') setShopOpened(true);
    const params = new URLSearchParams(searchParams);
    if (next === 'artists') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const navigate = useNavigate();
  const location = useLocation();
  const { isLoggedIn, attendingIds, toggleAttending } = useAttendingEvents();
  const [attendError, setAttendError] = useState(false);

  const { data: eventsData, error: eventError, loading: eventLoading } = useQuery(GET_SIGNINGEVENTS);

  const { data: artistData, error: artistError } = useQuery(GET_ARTISTSBYEVENTID, {
    variables: { eventId },
    skip: !eventId,
    fetchPolicy: 'cache-and-network',
  });

  const { data: allArtistsData, error: allArtistsError } = useQuery(GET_ARTIST_NAMES);

  const { data: goingData, refetch: refetchGoingCount } = useQuery(GET_EVENT_GOING_COUNT, {
    variables: { eventId },
    skip: !eventId,
    fetchPolicy: 'cache-and-network',
  });
  const goingCount: number | undefined = goingData?.eventGoingCount;

  const event = useMemo(() => {
    if (!eventsData?.signingEvent || !eventId) return null;
    return eventsData.signingEvent.find((e: any) => e.id === eventId);
  }, [eventsData, eventId]);

  // The event's artists are only known once both lists have arrived; until then the
  // grid shows placeholders rather than "No artists confirmed yet". If the image lookup
  // fails the names still show, just without pictures.
  const artistNamesSettled = !!allArtistsData?.artistNames || !!allArtistsError;
  const artistsReady = !!artistData?.mapArtistToEventByEventId && artistNamesSettled;

  // Map artist names to their full data (including filename for images), A–Z
  const artistsWithImages = useMemo(() => {
    if (!artistData?.mapArtistToEventByEventId) return [];
    if (!allArtistsData?.artistNames && !allArtistsError) return [];
    const artistNames: { name: string; filename?: string | null }[] = allArtistsData?.artistNames ?? [];

    return artistData.mapArtistToEventByEventId
      .map((eventArtist: any) => {
        const fullArtist = artistNames.find(
          (a: any) => a.name === eventArtist.artistName
        );
        return {
          name: eventArtist.artistName as string,
          filename: (fullArtist?.filename || null) as string | null,
        };
      })
      .sort((a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name));
  }, [artistData, allArtistsData, allArtistsError]);

  usePageTitle(event?.name ?? "Event");

  const handleAttendToggle = () => {
    if (!eventId) return;
    if (!isLoggedIn) {
      // Back to this event (and tab) after signing in.
      navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    setAttendError(false);
    toggleAttending(eventId)
      .then(() => refetchGoingCount())
      .catch(() => setAttendError(true));
  };

  const handleCalendarMenuOpen = (e: React.MouseEvent<HTMLElement>) => {
    setCalendarMenuAnchor(e.currentTarget);
  };

  const handleCalendarMenuClose = () => {
    setCalendarMenuAnchor(null);
  };

  const handleDownloadICal = () => {
    if (event) {
      downloadICalFile({
        name: event.name,
        startDate: event.startDate,
        endDate: event.endDate,
        city: event.city,
        url: event.url,
      });
    }
    handleCalendarMenuClose();
  };

  const handleAddToGoogle = () => {
    if (event) {
      const googleUrl = generateGoogleCalendarUrl({
        name: event.name,
        startDate: event.startDate,
        endDate: event.endDate,
        city: event.city,
        url: event.url,
      });
      window.open(googleUrl, '_blank');
    }
    handleCalendarMenuClose();
  };

  const handleAddToOutlook = () => {
    if (event) {
      const outlookUrl = generateOutlookCalendarUrl({
        name: event.name,
        startDate: event.startDate,
        endDate: event.endDate,
        city: event.city,
        url: event.url,
      });
      window.open(outlookUrl, '_blank');
    }
    handleCalendarMenuClose();
  };

  if (eventLoading) {
    return (
      <Box sx={styles.page} aria-busy="true">
        {backLink}
        <Box sx={styles.hero}>
          <Box>
            <SkeletonBar width={110} height={14} sx={{ mb: 2 }} />
            <SkeletonBar width="min(520px, 70%)" height={64} radius="8px" />
          </Box>
          <Box sx={[styles.panel, { height: 216 }]} />
        </Box>
        <Box sx={styles.artistsSection}>
          <Box sx={styles.grid}>
            {Array.from({ length: 8 }, (_, i) => (
              <Slab key={i} aspectRatio="1" />
            ))}
          </Box>
        </Box>
      </Box>
    );
  }

  if (eventError || !event) {
    return (
      <Box sx={styles.page}>
        {backLink}
        <Box component="p" sx={styles.statusMessage}>
          {eventError ? `Error loading event: ${eventError.message}` : 'Event not found'}
        </Box>
      </Box>
    );
  }

  const status = eventStatusLabel(event.startDate, event.endDate);
  const isPast = daysUntil(event.endDate) < 0;
  const confirmedCount = artistData?.mapArtistToEventByEventId?.length;
  // Shopping only makes sense before the event, once we know who's coming.
  const showShop = !isPast && artistsWithImages.length > 0;
  // Attendees work before any artists are confirmed, but not once the event is over.
  const showAttendees = !isPast;
  const showTabs = showShop || showAttendees;
  // A linked tab that doesn't apply (yet) falls back to the artists.
  const tab: EventTab =
    (requestedTab === 'cards' && !showShop) || (requestedTab === 'attendees' && !showAttendees) ? 'artists' : requestedTab;
  const tabOptions: SegmentOption<EventTab>[] = [
    { value: 'artists', label: `Artists · ${artistsReady ? artistsWithImages.length : '–'}`, ariaLabel: artistsReady ? `Artists · ${artistsWithImages.length}` : 'Artists' },
    ...(showShop ? [{ value: 'cards' as const, label: 'Bring cards to sign', shortLabel: 'Cards to sign' }] : []),
    ...(showAttendees
      ? [{
          value: 'attendees' as const,
          label: goingCount === undefined ? 'Attendees' : `Attendees · ${goingCount}`,
        }]
      : []),
  ];
  const hotelStay = event.city ? eventHotelStay(event.startDate, event.endDate) : null;
  const isAttending = attendingIds.has(event.id);

  return (
    <Box sx={styles.page}>
      {backLink}

      <Box sx={styles.hero}>
        <Box>
          <MonoLabel tone={isPast ? 'faint' : 'accent'} size={12} tracking="wide" sx={styles.eyebrow}>
            {!isPast && <LiveDot />}
            {status}
            {isAttending && (isPast ? " · You went" : " · You're going")}
          </MonoLabel>
          <Box component="h1" sx={styles.title}>{event.name}</Box>
          {event.url && (
            <Box
              component="a"
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              sx={styles.siteLink}
            >
              Visit event site
              <ArrowUpRight size={13} aria-hidden />
            </Box>
          )}
        </Box>

        <Box sx={styles.panel}>
          <Box component="dl" sx={{ m: 0 }}>
            <Box sx={styles.panelRow}>
              <Box component="dt" sx={styles.panelLabel}>Dates</Box>
              <Box component="dd" sx={styles.panelValue}>
                {formatDateRangeWithYear(event.startDate, event.endDate)}
              </Box>
            </Box>
            <Box sx={styles.panelRow}>
              <Box component="dt" sx={styles.panelLabel}>City</Box>
              <Box component="dd" sx={styles.panelValue}>{event.city}</Box>
            </Box>
            <Box sx={styles.panelRow}>
              <Box component="dt" sx={styles.panelLabel}>Artists</Box>
              <Box component="dd" sx={styles.panelValue}>
                {confirmedCount === undefined ? '—' : `${confirmedCount} confirmed`}
              </Box>
            </Box>
            <Box sx={styles.panelRow}>
              <Box component="dt" sx={styles.panelLabel}>Attendees</Box>
              <Box component="dd" sx={styles.panelValue}>
                {goingCount === undefined
                  ? '—'
                  : goingLabel(isAttending, goingCount, isPast) ?? (isPast ? 'No one marked' : 'No one yet')}
              </Box>
            </Box>
          </Box>
          <Box sx={styles.panelAction}>
            {!isPast && (
              <Box
                component="button"
                type="button"
                onClick={handleAttendToggle}
                aria-pressed={isAttending}
                sx={[styles.attendButton, isAttending && styles.attendButtonActive]}
              >
                {isAttending
                  ? <CheckCircle size={16} weight="fill" aria-hidden />
                  : <Ticket size={16} aria-hidden />}
                {isAttending ? "You're going" : "I'm going"}
              </Box>
            )}
            {attendError && (
              <Box component="p" role="alert" sx={styles.attendError}>
                Couldn't save that. Please try again.
              </Box>
            )}
            <Box
              component="button"
              type="button"
              onClick={handleCalendarMenuOpen}
              aria-haspopup="menu"
              aria-expanded={Boolean(calendarMenuAnchor)}
              aria-controls={calendarMenuAnchor ? 'add-to-calendar-menu' : undefined}
              sx={styles.calendarButton}
            >
              Add to calendar
              <CaretDown size={12} weight="fill" aria-hidden />
            </Box>
            {hotelStay && (
              <>
                <Box
                  component="a"
                  href={expediaHotelSearchUrl(event.city, hotelStay.checkIn, hotelStay.checkOut)}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() => trackAffiliateEvent('expedia_hotels_click', 'event', { event_name: event.name })}
                  sx={styles.hotelButton}
                >
                  <Bed size={16} aria-hidden />
                  Find hotels nearby
                  <ArrowUpRight size={13} aria-hidden />
                </Box>
                <Box component="p" sx={styles.hotelNote}>
                  Opens Expedia with your dates filled in. We may earn a commission.{' '}
                  <Box component={RouterLink} to="/affiliate-disclosure" sx={{ color: 'inherit' }}>Learn more</Box>
                </Box>
              </>
            )}
          </Box>
        </Box>
      </Box>

      <Menu
        id="add-to-calendar-menu"
        anchorEl={calendarMenuAnchor}
        open={Boolean(calendarMenuAnchor)}
        onClose={handleCalendarMenuClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: styles.menuPaper }}
      >
        <MenuItem onClick={handleAddToGoogle} sx={styles.menuItem}>
          <Calendar size={18} weight="duotone" aria-hidden />
          Google Calendar
        </MenuItem>
        <MenuItem onClick={handleAddToOutlook} sx={styles.menuItem}>
          <Calendar size={18} weight="duotone" aria-hidden />
          Outlook Calendar
        </MenuItem>
        <MenuItem onClick={handleDownloadICal} sx={styles.menuItem}>
          <DownloadSimple size={18} aria-hidden />
          Apple/Other (.ics)
        </MenuItem>
      </Menu>

      <Box sx={styles.artistsSection}>
        <Box sx={styles.sectionHeader}>
          {showTabs ? (
            <SegmentedControl
              options={tabOptions}
              value={tab}
              onChange={handleTabChange}
              aria-label="Event sections"
            />
          ) : (
            <Box component="h2" id="artists-attending" sx={styles.sectionTitle}>Artists attending</Box>
          )}
          {artistsWithImages.length > 1 && (!showTabs || tab === 'artists') && (
            <MonoLabel size={11} tracking="tight" sx={styles.sortHint}>A–Z</MonoLabel>
          )}
        </Box>

        <Box component="section" aria-label="Artists attending" hidden={showTabs && tab !== 'artists'}>

          {artistError && !artistData ? (
            <Box component="p" sx={styles.errorMessage}>Error loading artists</Box>
          ) : !artistsReady ? (
            <Box sx={styles.grid} aria-busy="true">
              {Array.from({ length: 4 }, (_, i) => (
                <Slab key={i} aspectRatio="1" />
              ))}
            </Box>
          ) : (
            <Box sx={styles.grid}>
              {artistsWithImages.length > 0 ? (
                artistsWithImages.map((artist: { name: string; filename: string | null }) => (
                  <Box
                    key={artist.name}
                    component={RouterLink}
                    to={`/allcards/${encodeURIComponent(artist.name)}`}
                    sx={styles.artistLink}
                  >
                    <Slab
                      src={artist.filename ? `${MEDIA_BASE_URL}/grid/${artist.filename}.jpg` : undefined}
                      alt={artist.name}
                      aspectRatio="1"
                      title={artist.name}
                      interactive
                      imgProps={{
                        srcSet: `${MEDIA_BASE_URL}/grid/${artist.filename}.jpg 300w`,
                        sizes: '(max-width: 720px) calc(50vw - 24px), 300px',
                        width: 300,
                        height: 300,
                      }}
                    />
                  </Box>
                ))
              ) : (
                <Box component="p" sx={styles.emptyMessage}>
                  No artists confirmed yet
                </Box>
              )}
            </Box>
          )}
        </Box>

        {showShop && (shopOpened || tab === 'cards') && (
          <Box hidden={tab !== 'cards'}>
            <EventShopSection artists={artistsWithImages.map((a: { name: string }) => a.name)} />
          </Box>
        )}

        {showAttendees && tab === 'attendees' && (
          <Box component="section" aria-label="Who's going">
            <EventAttendees
              eventId={event.id}
              isLoggedIn={isLoggedIn}
              isAttending={isAttending}
              goingCount={goingCount}
              onAttend={handleAttendToggle}
              attendError={attendError}
            />
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default EventDetail;
