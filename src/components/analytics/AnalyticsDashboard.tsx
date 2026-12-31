import { KeyboardEvent, ReactNode, useState } from 'react';
import { useSelector } from 'react-redux';
import { Navigate, Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { Box } from '@mui/material';
import { RootState } from '../../store/store';
import { GET_ACTIVITY_STATS, GET_EVENT_ATTENDANCE_STATS, GET_CLICK_STATS, GET_TOP_ARTISTS_BY_CLICKS, GET_CLICK_TIMESERIES, GET_PAGE_VIEW_COUNT, GET_PAGE_VIEW_TIMESERIES, GET_TOP_PAGES_BY_VIEWS, GET_UNIQUE_VISITORS_BY_MONTH, GET_SOCIAL_STATS, GET_EMAIL_STATS } from '../graphql/queries';
import { analyticsStyles as styles } from '../../styles/analytics-styles';
import MonoLabel from '../shared/MonoLabel';
import SegmentedControl, { SegmentOption } from '../shared/SegmentedControl';

type Range = 'today' | '7d' | '30d' | '90d' | 'all';

interface ClickStat { key: string; count: number; }
interface TopArtist { artistName: string; artistId: string | null; count: number; }
interface TimeseriesPoint { date: string; count: number; }
interface MonthlyVisitors { month: string; uniqueVisitors: number; pageViews: number; }

function formatMonth(month: string): string {
    const [y, m] = month.split('-').map(Number);
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m - 1, 1)));
}

const RANGES: { label: string; value: Range }[] = [
    { label: 'Today', value: 'today' },
    { label: '7d',  value: '7d' },
    { label: '30d', value: '30d' },
    { label: '90d', value: '90d' },
    { label: 'All', value: 'all' },
];

const RANGE_OPTIONS: SegmentOption<Range>[] = RANGES.map(({ label, value }) => ({ label, value }));

// ── Tabs ───────────────────────────────────────────────────────────────────────
// One area of the site per tab, so each screen is short; a tab only loads its own stats.

type Tab = 'overview' | 'traffic' | 'clicks' | 'members' | 'collections' | 'engagement' | 'email';

const TABS: { value: Tab; label: string; note: string }[] = [
    { value: 'overview',    label: 'Overview',          note: 'The headline numbers from each tab.' },
    { value: 'traffic',     label: 'Traffic',           note: 'Page loads and visitors, logged first-party (no cookies, independent of Google Analytics). Known bots are left out and counted on their own.' },
    { value: 'clicks',      label: 'Clicks',            note: 'Price-comparison clicks to vendors and outbound clicks to artists’ links.' },
    { value: 'members',     label: 'Members',           note: 'Signups and what members do with the tools.' },
    { value: 'collections', label: 'Collections',       note: 'Usernames, collection photos and public collection pages.' },
    { value: 'engagement',  label: 'Likes & comments',  note: 'Likes, comments and notifications on public collections.' },
    { value: 'email',       label: 'Email',             note: 'The daily updates email at 8 AM Pacific, and everything else the site emails members.' },
];
const isTab = (value: string | null): value is Tab => TABS.some((t) => t.value === value);

interface TileDef { key: string; label: string; }

// activityStats keys, by tab.
const MEMBER_TILES: TileDef[] = [
    { key: 'user_signup',           label: 'Signups' },
    { key: 'card_collected',        label: 'Cards collected' },
    { key: 'artist_followed',       label: 'Artist follows' },
    { key: 'event_attending',       label: 'Shows marked going' },
    { key: 'signing_order_created', label: 'Tracker orders' },
    { key: 'artist_sheet_printed',  label: 'Artist sheets' },
];

const COLLECTION_FIELD_LABELS: Record<string, string> = {
    signedNonfoil:   'Signed',
    signedFoil:      'Signed foil',
    wishlistSigned:  'Wishlist',
    artistProof:     'Artist proof',
    artistProofFoil: 'Artist proof foil',
};
const ORDER_KIND_LABELS: Record<string, string> = {
    personal: 'Personal tracker',
    group:    'Group order',
};

// socialStats keys. "total_" keys are how things stand now, whatever the range.
const COLLECTION_RANGE_TILES: TileDef[] = [
    { key: 'photo_uploaded',             label: 'Photos uploaded' },
    { key: 'photo_approved',             label: 'Photos approved' },
    { key: 'collection_made_public',     label: 'Collections made public' },
    { key: 'public_collection_view',     label: 'Public collection loads' },
    { key: 'collections_directory_view', label: 'Collections page loads' },
    { key: 'collection_reported',        label: 'Reports' },
];
const COLLECTION_NOW_TILES: TileDef[] = [
    { key: 'total_usernames',          label: 'Members with a username' },
    { key: 'total_public_collections', label: 'Public collections' },
    { key: 'total_public_photos',      label: 'Public photos' },
    { key: 'total_photos_waiting',     label: 'Photos waiting for review' },
    { key: 'total_open_reports',       label: 'Open reports' },
];
const PHOTO_KIND_LABELS: Record<string, string> = {
    signed:     'Signed card',
    altered:    'Altered card',
    painted_ap: 'Artist proof',
};
const SOCIAL_OUTCOMES: TileDef[] = [
    { key: 'photo_approved',          label: 'Approved' },
    { key: 'photo_declined',          label: 'Declined' },
    { key: 'photo_taken_down',        label: 'Taken down after approval' },
    { key: 'collection_made_public',  label: 'Collection turned on' },
    { key: 'collection_made_private', label: 'Collection turned off' },
];
const PROFILE_ACTIONS: TileDef[] = [
    { key: 'username_chosen',      label: 'Usernames chosen' },
    { key: 'attendee_name_shared', label: 'Names shown on going lists' },
    { key: 'photo_folder_created', label: 'Photo folders made' },
    { key: 'photos_reordered',     label: 'Photo orders saved' },
];

const ENGAGEMENT_BREAKDOWN: TileDef[] = [
    { key: 'like_page',     label: 'On a collection' },
    { key: 'like_photo',    label: 'On a photo' },
];
const COMMENT_BREAKDOWN: TileDef[] = [
    { key: 'comment_page',           label: 'On a collection' },
    { key: 'comment_photo',          label: 'On a photo' },
    { key: 'comment_removed_author', label: 'Removed by who wrote it' },
    { key: 'comment_removed_owner',  label: 'Removed by the collection owner' },
    { key: 'comment_removed_admin',  label: 'Removed by an admin' },
];

// emailStats keys: "daily_email_sent", "section:<name>", "unsubscribed:<kind>", "subscribers:<setting>".
const EMAIL_SECTION_LABELS: Record<string, string> = {
    activity:    'Likes and comments',
    artists:     'Artist updates',
    events:      'Signing events',
    new_artists: 'New artists',
};
const UNSUBSCRIBE_LABELS: Record<string, string> = {
    all_updates:           'Everything in the daily email',
    collection_activity:   'Likes and comments',
    artist_updates:        'Artist updates',
    local_events:          'Signing events',
    new_artists:           'New artists',
    group_order:           'A group order (member)',
    group_order_organizer: 'A group order (organizer)',
};
const SUBSCRIBER_TILES: TileDef[] = [
    { key: 'collectionActivity',     label: 'Likes and comments' },
    { key: 'artistUpdates',          label: 'Followed artists' },
    { key: 'allArtistUpdates',       label: 'All artists' },
    { key: 'localSigningEvents',     label: 'Local events' },
    { key: 'newArtistNotifications', label: 'New artists' },
];

// "prefix:name" keys from emailStats, as a labelled list, biggest first.
const prefixed = (stats: ClickStat[], prefix: string, labels: Record<string, string>): ClickStat[] =>
    stats
        .filter((s) => s.key.startsWith(`${prefix}:`))
        .map((s) => { const name = s.key.slice(prefix.length + 1); return { key: labels[name] ?? name, count: s.count }; })
        .sort((a, b) => b.count - a.count);

const relabel = (stats: ClickStat[], labels: Record<string, string>): ClickStat[] =>
    stats.map(s => ({ ...s, key: labels[s.key] ?? s.key }));

const PACIFIC_TZ = 'America/Los_Angeles';

const srOnly = {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap',
    border: 0,
} as const;

// "Today" as a pure calendar date (midnight UTC standing in for the Y/M/D) in Pacific time,
// so range math stays on the same day boundary the backend uses for its Pacific-bucketed stats.
function getPacificToday(): Date {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: PACIFIC_TZ,
        year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const get = (type: string) => parts.find(p => p.type === type)?.value ?? '0';
    return new Date(Date.UTC(Number(get('year')), Number(get('month')) - 1, Number(get('day'))));
}

function formatPacificDate(d: Date): string {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(d);
}

function getRangeLabel(range: Range): string {
    const today = getPacificToday();
    if (range === 'all') return 'All time';
    if (range === 'today') return `${formatPacificDate(today)} (PT)`;
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const start = new Date(today);
    start.setUTCDate(start.getUTCDate() - (days - 1));
    return `${formatPacificDate(start)} – ${formatPacificDate(today)} (PT)`;
}

function formatChartDate(dateStr: string): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(date);
}

function formatAxisDate(dateStr: string): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Round up to a clean axis maximum: 1, 2, 2.5, 5 or 10 × 10ⁿ. */
function niceMax(value: number): number {
    if (value <= 1) return 1;
    const magnitude = 10 ** Math.floor(Math.log10(value));
    const step = [1, 2, 2.5, 5, 10].find(s => s * magnitude >= value) ?? 10;
    return step * magnitude;
}

/** 1,284 / 12.9K / 4.2M — for stat tiles. */
function compact(n: number): string {
    return n < 10000
        ? n.toLocaleString()
        : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

// ── Charts ─────────────────────────────────────────────────────────────────────

/** Single-series daily column chart with a hover/keyboard tooltip and a table view. */
function ColumnChart({ data, label, loading }: { data: TimeseriesPoint[]; label: string; loading: boolean }) {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    if (loading) {
        return <Box sx={styles.noData}>Loading…</Box>;
    }
    if (data.length === 0) {
        return <Box sx={styles.noData}>No data</Box>;
    }

    const axisMax = niceMax(Math.max(...data.map(p => p.count)));
    const active = activeIndex !== null ? data[activeIndex] : null;

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        const last = data.length - 1;
        const current = activeIndex ?? (e.key === 'ArrowLeft' || e.key === 'End' ? last + 1 : -1);
        const next =
            e.key === 'ArrowRight' ? Math.min(current + 1, last)
            : e.key === 'ArrowLeft' ? Math.max(current - 1, 0)
            : e.key === 'Home' ? 0
            : e.key === 'End' ? last
            : null;
        if (next === null) return;
        e.preventDefault();
        setActiveIndex(next);
    };

    return (
        <>
            <Box sx={styles.chartWrap}>
                <Box sx={styles.yAxis} aria-hidden>
                    <span>{axisMax.toLocaleString()}</span>
                    <span>0</span>
                </Box>
                <Box
                    role="group"
                    tabIndex={0}
                    aria-label={`${label} chart. Use the arrow keys to read each day.`}
                    onKeyDown={handleKeyDown}
                    onBlur={() => setActiveIndex(null)}
                    onMouseLeave={() => setActiveIndex(null)}
                    sx={styles.plot}
                >
                    {data.map(({ date, count }, i) => (
                        <Box
                            key={date}
                            onMouseEnter={() => setActiveIndex(i)}
                            sx={[styles.slot, activeIndex === i ? styles.slotActive : {}]}
                        >
                            <Box
                                sx={[
                                    styles.bar,
                                    { height: `${(count / axisMax) * 100}%` },
                                    activeIndex !== null && activeIndex !== i ? styles.barDimmed : {},
                                ]}
                            />
                        </Box>
                    ))}

                    {active && (
                        <Box sx={[styles.tooltip, { left: `${((activeIndex! + 0.5) / data.length) * 100}%` }]} aria-hidden>
                            <Box sx={styles.tooltipDate}>{formatChartDate(active.date)}</Box>
                            <Box sx={styles.tooltipValue}>{active.count.toLocaleString()}</Box>
                        </Box>
                    )}
                    <Box component="span" aria-live="polite" sx={srOnly}>
                        {active ? `${formatChartDate(active.date)}: ${active.count.toLocaleString()}` : ''}
                    </Box>
                </Box>
                <Box sx={styles.xAxis} aria-hidden>
                    <span>{formatAxisDate(data[0].date)}</span>
                    {data.length > 1 && <span>{formatAxisDate(data[data.length - 1].date)}</span>}
                </Box>
            </Box>

            <Box component="details" sx={styles.tableToggle}>
                <summary>Show as table</summary>
                <Box sx={styles.tableScroll}>
                    <Box component="table" sx={[styles.table, { mt: 0 }]}>
                        <thead>
                            <tr>
                                <th scope="col">Date</th>
                                <th scope="col" className="num">{label}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.map(({ date, count }) => (
                                <tr key={date}>
                                    <td>{formatChartDate(date)}</td>
                                    <td className="num">{count.toLocaleString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </Box>
                </Box>
            </Box>
        </>
    );
}

function StatTile({ label, value, text = false }: { label: string; value: string; text?: boolean }) {
    return (
        <Box role="group" aria-label={label} sx={styles.tile}>
            <Box component="span" title={value} sx={[styles.tileValue, text ? styles.tileValueText : {}]}>
                {value}
            </Box>
            <MonoLabel tracking="tight">{label}</MonoLabel>
        </Box>
    );
}

function Panel({ title, note, aside, children }: { title: string; note?: string; aside?: ReactNode; children: ReactNode }) {
    return (
        <Box component="section" sx={styles.panel}>
            <Box sx={styles.panelHeader}>
                <Box component="h2" sx={styles.panelTitle}>{title}</Box>
                {aside}
            </Box>
            {note && <Box component="p" sx={styles.panelNote}>{note}</Box>}
            {children}
        </Box>
    );
}

function TimeseriesPanel({ title, note, data, loading }: { title: string; note: string; data: TimeseriesPoint[]; loading: boolean }) {
    const total = data.reduce((s, p) => s + p.count, 0);
    const peak = data.reduce<TimeseriesPoint | null>((best, p) => (!best || p.count > best.count ? p : best), null);
    return (
        <Panel
            title={title}
            note={note}
            aside={!loading && data.length > 0 && (
                <MonoLabel tracking="tight" sx={styles.peak}>
                    {total.toLocaleString()} total
                    {peak && peak.count > 0 && ` · peak ${peak.count.toLocaleString()} on ${formatAxisDate(peak.date)}`}
                </MonoLabel>
            )}
        >
            <ColumnChart data={data} label={title} loading={loading} />
        </Panel>
    );
}

function BarList({ title, stats, loading }: { title: string; stats: ClickStat[]; loading: boolean }) {
    const max = Math.max(...stats.map(s => s.count), 1);
    return (
        <Panel title={title}>
            {loading ? (
                <Box sx={styles.noData}>Loading…</Box>
            ) : stats.length === 0 ? (
                <Box sx={styles.noData}>No data</Box>
            ) : (
                <Box component="ul" sx={styles.barList}>
                    {stats.map(({ key, count }) => (
                        <li key={key}>
                            <Box sx={styles.barRowHead}>
                                <Box component="span" title={key} sx={styles.barLabel}>{key}</Box>
                                <Box component="span" sx={styles.barCount}>{count.toLocaleString()}</Box>
                            </Box>
                            <Box sx={styles.track} aria-hidden>
                                <Box sx={[styles.fill, { width: `${(count / max) * 100}%` }]} />
                            </Box>
                        </li>
                    ))}
                </Box>
            )}
        </Panel>
    );
}

// A labelled row of tiles: "In range" or "Right now", so the two are never mixed up.
function TileGroup({ label, cols = 6, children }: { label?: string; cols?: number; children: ReactNode }) {
    return (
        <Box sx={styles.tileGroup}>
            {label && <MonoLabel tracking="wide" size={11} sx={styles.tileGroupLabel}>{label}</MonoLabel>}
            <Box sx={[styles.tiles, { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }]}>{children}</Box>
        </Box>
    );
}

function Tabs({ value, onChange }: { value: Tab; onChange: (tab: Tab) => void }) {
    const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const next = TABS[(index + step + TABS.length) % TABS.length].value;
        onChange(next);
        document.getElementById(`analytics-tab-${next}`)?.focus();
    };
    return (
        <Box role="tablist" aria-label="Analytics sections" sx={styles.tabs}>
            {TABS.map((t, i) => (
                <Box
                    component="button"
                    type="button"
                    role="tab"
                    key={t.value}
                    id={`analytics-tab-${t.value}`}
                    aria-selected={value === t.value}
                    aria-controls="analytics-panel"
                    tabIndex={value === t.value ? 0 : -1}
                    onClick={() => onChange(t.value)}
                    onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => handleKeyDown(e, i)}
                    sx={[styles.tab, value === t.value ? styles.tabActive : {}]}
                >
                    {t.label}
                </Box>
            ))}
        </Box>
    );
}

function TopArtistsPanel({ artists, loading }: { artists: TopArtist[]; loading: boolean }) {
    return (
        <Panel title="Top artists by clicks">
            {loading ? (
                <Box sx={styles.noData}>Loading…</Box>
            ) : artists.length === 0 ? (
                <Box sx={styles.noData}>No data</Box>
            ) : (
                <Box component="table" sx={styles.table}>
                    <thead>
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Artist</th>
                            <th scope="col" className="num">Clicks</th>
                        </tr>
                    </thead>
                    <tbody>
                        {artists.map(({ artistName, count }, i) => (
                            <tr key={artistName}>
                                <td className="rank">{i + 1}</td>
                                <td>
                                    <Link to={`/artist/${encodeURIComponent(artistName)}`}>{artistName}</Link>
                                </td>
                                <td className="num">{count.toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </Box>
            )}
        </Panel>
    );
}

function VisitorsPanel({ months, loading }: { months: MonthlyVisitors[]; loading: boolean }) {
    return (
        <Panel
            title="Unique visitors by month"
            note="Distinct browsers per Pacific calendar month, via an anonymous id (hashed IP + user agent) that resets monthly. Not affected by the range switch."
        >
            {loading ? (
                <Box sx={styles.noData}>Loading…</Box>
            ) : months.length === 0 ? (
                <Box sx={styles.noData}>No data</Box>
            ) : (
                <Box component="table" sx={styles.table}>
                    <thead>
                        <tr>
                            <th scope="col">Month</th>
                            <th scope="col" className="num">Unique visitors</th>
                            <th scope="col" className="num">Page loads</th>
                            <th scope="col" className="num">Loads / visitor</th>
                        </tr>
                    </thead>
                    <tbody>
                        {months.map(({ month, uniqueVisitors, pageViews }) => (
                            <tr key={month}>
                                <td>{formatMonth(month)}</td>
                                <td className="num">{uniqueVisitors.toLocaleString()}</td>
                                <td className="num">{pageViews.toLocaleString()}</td>
                                <td className="num">{uniqueVisitors ? (pageViews / uniqueVisitors).toFixed(1) : '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </Box>
            )}
        </Panel>
    );
}

// ── Page ───────────────────────────────────────────────────────────────────────

export default function AnalyticsDashboard() {
    const authUser = useSelector((state: RootState) => state.auth.user);
    const isAdmin = authUser?.role === 'admin';
    const [range, setRange] = useState<Range>('30d');
    // The tab lives in the URL, so a section can be linked to and survives a reload.
    const [searchParams, setSearchParams] = useSearchParams();
    const tabParam = searchParams.get('tab');
    const tab: Tab = isTab(tabParam) ? tabParam : 'overview';
    const setTab = (next: Tab) => setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });

    const rangeVar = range === 'all' ? null : range;
    // network-only: never render cached numbers (the persisted Apollo cache can be up to 24h old);
    // each section shows a loading placeholder until fresh stats arrive. Only the open tab's
    // queries run.
    const forTabs = (...tabs: Tab[]) => ({ skip: !isAdmin || !tabs.includes(tab), fetchPolicy: 'network-only' as const });
    const ranged = (...tabs: Tab[]) => ({ variables: { range: rangeVar }, ...forTabs(...tabs) });

    const { data: pageViewCountData, loading: pageViewCountLoading } = useQuery(GET_PAGE_VIEW_COUNT, ranged('overview', 'traffic'));
    const { data: botPageViewCountData, loading: botPageViewCountLoading } = useQuery(GET_PAGE_VIEW_COUNT, {
        variables: { range: rangeVar, bots: true },
        ...forTabs('traffic'),
    });
    const { data: pageViewTimeseriesData, loading: pageViewTimeseriesLoading } = useQuery(GET_PAGE_VIEW_TIMESERIES, ranged('overview', 'traffic'));
    const { data: topPagesData, loading: topPagesLoading } = useQuery(GET_TOP_PAGES_BY_VIEWS, {
        variables: { range: rangeVar, limit: 10 },
        ...forTabs('traffic'),
    });
    // Monthly by nature, so it ignores the range switch.
    const { data: visitorsData, loading: visitorsLoading } = useQuery(GET_UNIQUE_VISITORS_BY_MONTH, {
        variables: { months: 12 },
        ...forTabs('traffic'),
    });

    const { data: vendorData, loading: vendorLoading } = useQuery(GET_CLICK_STATS, {
        variables: { range: rangeVar, groupBy: 'vendor' },
        ...forTabs('overview', 'clicks'),
    });
    const { data: platformData, loading: platformLoading } = useQuery(GET_CLICK_STATS, {
        variables: { range: rangeVar, groupBy: 'platform' },
        ...forTabs('overview', 'clicks'),
    });
    const { data: placementData, loading: placementLoading } = useQuery(GET_CLICK_STATS, {
        variables: { range: rangeVar, groupBy: 'placement' },
        ...forTabs('clicks'),
    });
    const { data: artistData, loading: artistLoading } = useQuery(GET_TOP_ARTISTS_BY_CLICKS, {
        variables: { range: rangeVar, limit: 10 },
        ...forTabs('clicks'),
    });
    const { data: timeseriesData, loading: timeseriesLoading } = useQuery(GET_CLICK_TIMESERIES, ranged('clicks'));

    const { data: activityData, loading: activityLoading } = useQuery(GET_ACTIVITY_STATS, ranged('overview', 'traffic', 'members', 'email'));
    const { data: collectionData, loading: collectionLoading } = useQuery(GET_ACTIVITY_STATS, {
        variables: { range: rangeVar, type: 'card_collected' },
        ...forTabs('members'),
    });
    const { data: orderKindData, loading: orderKindLoading } = useQuery(GET_ACTIVITY_STATS, {
        variables: { range: rangeVar, type: 'signing_order_created' },
        ...forTabs('members'),
    });
    const { data: goingMarksData, loading: goingMarksLoading } = useQuery(GET_ACTIVITY_STATS, {
        variables: { range: rangeVar, type: 'event_attending' },
        ...forTabs('members'),
    });
    // A current headcount, so it ignores the range switch.
    const { data: goingNowData, loading: goingNowLoading } = useQuery(GET_EVENT_ATTENDANCE_STATS, forTabs('members'));

    const { data: socialData, loading: socialLoading } = useQuery(GET_SOCIAL_STATS, ranged('overview', 'collections', 'engagement'));
    const { data: photoKindData, loading: photoKindLoading } = useQuery(GET_ACTIVITY_STATS, {
        variables: { range: rangeVar, type: 'photo_uploaded' },
        ...forTabs('collections'),
    });
    const { data: emailData, loading: emailLoading } = useQuery(GET_EMAIL_STATS, ranged('overview', 'email'));

    if (!isAdmin) return <Navigate to="/" replace />;

    const tileValue = (loading: boolean, value: string) => (loading ? '—' : value);
    const countTile = (loading: boolean, n: number) => tileValue(loading, compact(n));

    // Traffic
    const totalPageViews    = pageViewCountData?.pageViewCount ?? 0;
    const totalBotPageViews = botPageViewCountData?.pageViewCount ?? 0;
    const pageViewTimeseries: TimeseriesPoint[] = pageViewTimeseriesData?.pageViewTimeseries ?? [];
    const topPages: ClickStat[] = topPagesData?.topPagesByViews ?? [];
    const monthlyVisitors: MonthlyVisitors[] = [...(visitorsData?.uniqueVisitorsByMonth ?? [])].reverse();

    // Clicks
    const vendorStats: ClickStat[]    = vendorData?.clickStats ?? [];
    const platformStats: ClickStat[]  = platformData?.clickStats ?? [];
    const placementStats: ClickStat[] = placementData?.clickStats ?? [];
    const topArtists: TopArtist[]     = artistData?.topArtistsByClicks ?? [];
    const timeseries: TimeseriesPoint[] = timeseriesData?.clickTimeseries ?? [];
    const totalPriceClicks    = vendorStats.reduce((s, r) => s + r.count, 0);
    const totalOutboundClicks = platformStats.reduce((s, r) => s + r.count, 0);

    // Members
    const activityCounts: Record<string, number> = Object.fromEntries(
        (activityData?.activityStats ?? []).map((s: ClickStat) => [s.key, s.count]),
    );
    const activity = (key: string) => activityCounts[key] ?? 0;
    const collectionStats = relabel(collectionData?.activityStats ?? [], COLLECTION_FIELD_LABELS);
    const orderKindStats  = relabel(orderKindData?.activityStats ?? [], ORDER_KIND_LABELS);

    // Collections, likes and comments
    const socialCounts: Record<string, number> = Object.fromEntries(
        (socialData?.socialStats ?? []).map((s: ClickStat) => [s.key, s.count]),
    );
    const social = (key: string) => socialCounts[key] ?? 0;
    const listed = (rows: TileDef[]): ClickStat[] => rows
        .map(({ key, label }) => ({ key: label, count: social(key) }))
        .filter((s) => s.count > 0);
    const photoKindStats = relabel(photoKindData?.activityStats ?? [], PHOTO_KIND_LABELS);
    const likes    = social('like_page') + social('like_photo');
    const comments = social('comment_page') + social('comment_photo');
    const commentsRemoved = social('comment_removed_author') + social('comment_removed_owner') + social('comment_removed_admin');

    // Email
    const emailStats: ClickStat[] = emailData?.emailStats ?? [];
    const emailCount = (key: string) => emailStats.find((s) => s.key === key)?.count ?? 0;
    const sectionStats = prefixed(emailStats, 'section', EMAIL_SECTION_LABELS);
    const unsubscribeStats = prefixed(emailStats, 'unsubscribed', UNSUBSCRIBE_LABELS);
    const totalUnsubscribes = unsubscribeStats.reduce((sum, s) => sum + s.count, 0);

    const pageLoadsChart = (
        <TimeseriesPanel
            title="Daily page loads"
            note="Every page navigation, bots left out. Loads from before bot filtering was added can't be classified and are included."
            data={pageViewTimeseries}
            loading={pageViewTimeseriesLoading}
        />
    );
    const current = TABS.find((t) => t.value === tab)!;

    return (
        <Box sx={styles.page}>
            <Box sx={styles.inner}>

                {/* Header + range switch */}
                <Box sx={styles.hero}>
                    <Box>
                        <MonoLabel tone="accent" size={12} tracking="wide" sx={styles.eyebrow}>
                            Admin
                        </MonoLabel>
                        <Box component="h1" sx={styles.title}>Analytics</Box>
                        <MonoLabel tracking="tight" uppercase={false} size={12} sx={styles.rangeLabel}>
                            {getRangeLabel(range)}
                        </MonoLabel>
                    </Box>
                    <SegmentedControl
                        options={RANGE_OPTIONS}
                        value={range}
                        onChange={setRange}
                        aria-label="Date range"
                    />
                </Box>

                <Tabs value={tab} onChange={setTab} />

                <Box
                    role="tabpanel"
                    id="analytics-panel"
                    aria-labelledby={`analytics-tab-${tab}`}
                    sx={styles.tabPanel}
                >
                    <Box component="p" sx={styles.tabNote}>
                        {current.note} Counts only: none of these record who did what.
                    </Box>

                    {tab === 'overview' && (
                        <Box sx={styles.stack}>
                            <TileGroup label="In range" cols={4}>
                                <StatTile label="Page loads"      value={countTile(pageViewCountLoading, totalPageViews)} />
                                <StatTile label="Signups"         value={countTile(activityLoading, activity('user_signup'))} />
                                <StatTile label="Outbound clicks" value={countTile(platformLoading, totalOutboundClicks)} />
                                <StatTile label="Price clicks"    value={countTile(vendorLoading, totalPriceClicks)} />
                                <StatTile label="Cards collected" value={countTile(activityLoading, activity('card_collected'))} />
                                <StatTile label="Photos uploaded" value={countTile(socialLoading, social('photo_uploaded'))} />
                                <StatTile label="Likes and comments" value={countTile(socialLoading, likes + comments)} />
                                <StatTile label="Daily emails sent" value={countTile(emailLoading, emailCount('daily_email_sent'))} />
                            </TileGroup>
                            <TileGroup label="Right now" cols={4}>
                                <StatTile label="Public collections"        value={countTile(socialLoading, social('total_public_collections'))} />
                                <StatTile label="Photos waiting for review" value={countTile(socialLoading, social('total_photos_waiting'))} />
                                <StatTile label="Open reports"              value={countTile(socialLoading, social('total_open_reports'))} />
                                <StatTile label="Daily email: likes and comments on" value={countTile(emailLoading, emailCount('subscribers:collectionActivity'))} />
                            </TileGroup>
                            {pageLoadsChart}
                        </Box>
                    )}

                    {tab === 'traffic' && (
                        <Box sx={styles.stack}>
                            <TileGroup label="In range" cols={3}>
                                <StatTile label="Page loads"         value={countTile(pageViewCountLoading, totalPageViews)} />
                                <StatTile label="Bot page loads"     value={countTile(botPageViewCountLoading, totalBotPageViews)} />
                                <StatTile label="Flavor text visits" value={countTile(activityLoading, activity('random_flavor_visit'))} />
                            </TileGroup>
                            {pageLoadsChart}
                            <Box sx={styles.twoUp}>
                                <BarList title="Top pages by loads" stats={topPages} loading={topPagesLoading} />
                                <VisitorsPanel months={monthlyVisitors} loading={visitorsLoading} />
                            </Box>
                        </Box>
                    )}

                    {tab === 'clicks' && (
                        <Box sx={styles.stack}>
                            <TileGroup label="In range" cols={4}>
                                <StatTile label="Outbound clicks" value={countTile(platformLoading, totalOutboundClicks)} />
                                <StatTile label="Price clicks"    value={countTile(vendorLoading, totalPriceClicks)} />
                                <StatTile label="Top vendor"      value={tileValue(vendorLoading, vendorStats[0]?.key ?? '—')} text />
                                <StatTile label="Top artist"      value={tileValue(artistLoading, topArtists[0]?.artistName ?? '—')} text />
                            </TileGroup>
                            <TimeseriesPanel
                                title="Daily clicks"
                                note="Price-comparison vendor clicks plus outbound artist link clicks (social, store, etc.), combined."
                                data={timeseries}
                                loading={timeseriesLoading}
                            />
                            <Box sx={styles.twoUp}>
                                <BarList title="Price clicks by vendor" stats={vendorStats}   loading={vendorLoading} />
                                <BarList title="Outbound by platform"   stats={platformStats} loading={platformLoading} />
                            </Box>
                            <Box sx={styles.twoUp}>
                                <BarList title="Price clicks by placement · vendor" stats={placementStats} loading={placementLoading} />
                                <TopArtistsPanel artists={topArtists} loading={artistLoading} />
                            </Box>
                        </Box>
                    )}

                    {tab === 'members' && (
                        <Box sx={styles.stack}>
                            <TileGroup label="In range">
                                {MEMBER_TILES.map(({ key, label }) => (
                                    <StatTile key={key} label={label} value={countTile(activityLoading, activity(key))} />
                                ))}
                            </TileGroup>
                            <Box sx={styles.twoUp}>
                                <BarList title="Cards collected by type" stats={collectionStats} loading={collectionLoading} />
                                <BarList title="Tracker orders by kind"  stats={orderKindStats}  loading={orderKindLoading} />
                            </Box>
                            <Box sx={styles.twoUp}>
                                <BarList title="Going now · upcoming shows"   stats={goingNowData?.eventAttendanceStats ?? []} loading={goingNowLoading} />
                                <BarList title="Shows marked going in range" stats={goingMarksData?.activityStats ?? []}   loading={goingMarksLoading} />
                            </Box>
                        </Box>
                    )}

                    {tab === 'collections' && (
                        <Box sx={styles.stack}>
                            <TileGroup label="In range">
                                {COLLECTION_RANGE_TILES.map(({ key, label }) => (
                                    <StatTile key={key} label={label} value={countTile(socialLoading, social(key))} />
                                ))}
                            </TileGroup>
                            <TileGroup label="Right now" cols={5}>
                                {COLLECTION_NOW_TILES.map(({ key, label }) => (
                                    <StatTile key={key} label={label} value={countTile(socialLoading, social(key))} />
                                ))}
                            </TileGroup>
                            <Box sx={styles.threeUp}>
                                <BarList title="Photos uploaded by type"        stats={photoKindStats}            loading={photoKindLoading} />
                                <BarList title="Reviews and collection switches" stats={listed(SOCIAL_OUTCOMES)}   loading={socialLoading} />
                                <BarList title="Profiles and photo tools"        stats={listed(PROFILE_ACTIONS)}   loading={socialLoading} />
                            </Box>
                        </Box>
                    )}

                    {tab === 'engagement' && (
                        <Box sx={styles.stack}>
                            <TileGroup label="In range" cols={4}>
                                <StatTile label="Likes"               value={countTile(socialLoading, likes)} />
                                <StatTile label="Comments"            value={countTile(socialLoading, comments)} />
                                <StatTile label="Comments removed"    value={countTile(socialLoading, commentsRemoved)} />
                                <StatTile label="Notification visits" value={countTile(socialLoading, social('notifications_read'))} />
                            </TileGroup>
                            <TileGroup label="Right now" cols={4}>
                                <StatTile label="Likes now"    value={countTile(socialLoading, social('total_likes'))} />
                                <StatTile label="Comments now" value={countTile(socialLoading, social('total_comments'))} />
                            </TileGroup>
                            <Box sx={styles.twoUp}>
                                <BarList title="Likes by kind"    stats={listed(ENGAGEMENT_BREAKDOWN)} loading={socialLoading} />
                                <BarList title="Comments by kind" stats={listed(COMMENT_BREAKDOWN)}    loading={socialLoading} />
                            </Box>
                        </Box>
                    )}

                    {tab === 'email' && (
                        <Box sx={styles.stack}>
                            <TileGroup label="In range" cols={3}>
                                <StatTile label="Daily emails sent" value={countTile(emailLoading, emailCount('daily_email_sent'))} />
                                <StatTile label="All emails sent"   value={countTile(activityLoading, activity('email_sent'))} />
                                <StatTile label="Unsubscribes"      value={countTile(emailLoading, totalUnsubscribes)} />
                            </TileGroup>
                            <TileGroup label="Right now · members with each turned on" cols={5}>
                                {SUBSCRIBER_TILES.map(({ key, label }) => (
                                    <StatTile key={key} label={label} value={countTile(emailLoading, emailCount(`subscribers:${key}`))} />
                                ))}
                            </TileGroup>
                            <Box sx={styles.twoUp}>
                                <BarList title="Sections in daily emails"            stats={sectionStats}     loading={emailLoading} />
                                <BarList title="Unsubscribes by what was turned off" stats={unsubscribeStats} loading={emailLoading} />
                            </Box>
                        </Box>
                    )}
                </Box>
            </Box>
        </Box>
    );
}
