import { KeyboardEvent, ReactNode, useState } from 'react';
import { useSelector } from 'react-redux';
import { Navigate, Link } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { Box } from '@mui/material';
import { RootState } from '../../store/store';
import { GET_ACTIVITY_STATS, GET_EVENT_ATTENDANCE_STATS, GET_CLICK_STATS, GET_TOP_ARTISTS_BY_CLICKS, GET_CLICK_TIMESERIES, GET_PAGE_VIEW_COUNT, GET_PAGE_VIEW_TIMESERIES, GET_TOP_PAGES_BY_VIEWS, GET_UNIQUE_VISITORS_BY_MONTH, GET_SOCIAL_STATS } from '../graphql/queries';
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

// Keys returned by the activityStats query, in display order.
const ACTIVITY_TILES: { key: string; label: string }[] = [
    { key: 'user_signup',           label: 'Signups' },
    { key: 'email_sent',            label: 'Emails sent' },
    { key: 'card_collected',        label: 'Cards collected' },
    { key: 'artist_followed',       label: 'Artist follows' },
    { key: 'event_attending',       label: 'Events marked going' },
    { key: 'signing_order_created', label: 'Tracker orders' },
    { key: 'artist_sheet_printed',  label: 'Artist sheets' },
    { key: 'random_flavor_visit',   label: 'Flavor text visits' },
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

// Social features: what happened in the range, then how things stand now.
const SOCIAL_TILES: { key: string; label: string }[] = [
    { key: 'photo_uploaded',         label: 'Photos uploaded' },
    { key: 'photo_approved',         label: 'Photos approved' },
    { key: 'collection_made_public', label: 'Collections made public' },
    { key: 'public_collection_view', label: 'Public collection loads' },
    { key: 'username_chosen',        label: 'Usernames chosen' },
    { key: 'attendee_name_shared',   label: 'Names shown on going lists' },
];
const SOCIAL_TOTAL_TILES: { key: string; label: string }[] = [
    { key: 'total_usernames',          label: 'Members with a username' },
    { key: 'total_public_collections', label: 'Public collections' },
    { key: 'total_public_photos',      label: 'Public photos' },
    { key: 'total_photos_waiting',     label: 'Photos waiting for review' },
    { key: 'total_open_reports',       label: 'Open reports' },
    { key: 'collection_reported',      label: 'Reports in range' },
];
const PHOTO_KIND_LABELS: Record<string, string> = {
    signed:     'Signed card',
    altered:    'Altered card',
    painted_ap: 'Painted artist proof',
};
const SOCIAL_OUTCOMES: { key: string; label: string }[] = [
    { key: 'photo_approved',          label: 'Approved' },
    { key: 'photo_declined',          label: 'Declined' },
    { key: 'photo_taken_down',        label: 'Taken down after approval' },
    { key: 'collection_made_public',  label: 'Collection turned on' },
    { key: 'collection_made_private', label: 'Collection turned off' },
];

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
        <Box sx={styles.tile}>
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

// ── Page ───────────────────────────────────────────────────────────────────────

export default function AnalyticsDashboard() {
    const authUser = useSelector((state: RootState) => state.auth.user);
    const isAdmin = authUser?.role === 'admin';
    const [range, setRange] = useState<Range>('30d');

    const rangeVar = range === 'all' ? null : range;
    // network-only: never render cached numbers (the persisted Apollo cache can be up to 24h old);
    // each section shows a loading placeholder until fresh stats arrive.
    const queryOptions = { skip: !isAdmin, fetchPolicy: 'network-only' as const };

    const { data: vendorData, loading: vendorLoading } = useQuery(GET_CLICK_STATS, {
        variables: { range: rangeVar, groupBy: 'vendor' },
        ...queryOptions,
    });
    const { data: platformData, loading: platformLoading } = useQuery(GET_CLICK_STATS, {
        variables: { range: rangeVar, groupBy: 'platform' },
        ...queryOptions,
    });
    const { data: placementData, loading: placementLoading } = useQuery(GET_CLICK_STATS, {
        variables: { range: rangeVar, groupBy: 'placement' },
        ...queryOptions,
    });
    const { data: artistData, loading: artistLoading } = useQuery(GET_TOP_ARTISTS_BY_CLICKS, {
        variables: { range: rangeVar, limit: 10 },
        ...queryOptions,
    });
    const { data: timeseriesData, loading: timeseriesLoading } = useQuery(GET_CLICK_TIMESERIES, {
        variables: { range: rangeVar },
        ...queryOptions,
    });
    const { data: pageViewCountData, loading: pageViewCountLoading } = useQuery(GET_PAGE_VIEW_COUNT, {
        variables: { range: rangeVar },
        ...queryOptions,
    });
    const { data: botPageViewCountData, loading: botPageViewCountLoading } = useQuery(GET_PAGE_VIEW_COUNT, {
        variables: { range: rangeVar, bots: true },
        ...queryOptions,
    });
    const { data: pageViewTimeseriesData, loading: pageViewTimeseriesLoading } = useQuery(GET_PAGE_VIEW_TIMESERIES, {
        variables: { range: rangeVar },
        ...queryOptions,
    });
    const { data: topPagesData, loading: topPagesLoading } = useQuery(GET_TOP_PAGES_BY_VIEWS, {
        variables: { range: rangeVar, limit: 10 },
        ...queryOptions,
    });

    const { data: activityData, loading: activityLoading } = useQuery(GET_ACTIVITY_STATS, {
        variables: { range: rangeVar },
        ...queryOptions,
    });
    const { data: collectionData, loading: collectionLoading } = useQuery(GET_ACTIVITY_STATS, {
        variables: { range: rangeVar, type: 'card_collected' },
        ...queryOptions,
    });
    const { data: orderKindData, loading: orderKindLoading } = useQuery(GET_ACTIVITY_STATS, {
        variables: { range: rangeVar, type: 'signing_order_created' },
        ...queryOptions,
    });
    const { data: goingMarksData, loading: goingMarksLoading } = useQuery(GET_ACTIVITY_STATS, {
        variables: { range: rangeVar, type: 'event_attending' },
        ...queryOptions,
    });
    const { data: socialData, loading: socialLoading } = useQuery(GET_SOCIAL_STATS, {
        variables: { range: rangeVar },
        ...queryOptions,
    });
    const { data: photoKindData, loading: photoKindLoading } = useQuery(GET_ACTIVITY_STATS, {
        variables: { range: rangeVar, type: 'photo_uploaded' },
        ...queryOptions,
    });
    // A current headcount, so it ignores the range switch.
    const { data: goingNowData, loading: goingNowLoading } = useQuery(GET_EVENT_ATTENDANCE_STATS, queryOptions);

    // Monthly by nature, so it ignores the range switch.
    const { data: visitorsData, loading: visitorsLoading } = useQuery(GET_UNIQUE_VISITORS_BY_MONTH, {
        variables: { months: 12 },
        ...queryOptions,
    });

    if (!isAdmin) return <Navigate to="/" replace />;

    const monthlyVisitors: MonthlyVisitors[] = [...(visitorsData?.uniqueVisitorsByMonth ?? [])].reverse();

    const vendorStats: ClickStat[]         = vendorData?.clickStats ?? [];
    const platformStats: ClickStat[]       = platformData?.clickStats ?? [];
    const placementStats: ClickStat[]      = placementData?.clickStats ?? [];
    const topArtists: TopArtist[]          = artistData?.topArtistsByClicks ?? [];
    const timeseries: TimeseriesPoint[]    = timeseriesData?.clickTimeseries ?? [];
    const topPages: ClickStat[]            = topPagesData?.topPagesByViews ?? [];
    const pageViewTimeseries: TimeseriesPoint[] = pageViewTimeseriesData?.pageViewTimeseries ?? [];

    const totalPriceClicks    = vendorStats.reduce((s, r) => s + r.count, 0);
    const totalOutboundClicks = platformStats.reduce((s, r) => s + r.count, 0);
    const totalPageViews      = pageViewCountData?.pageViewCount ?? 0;
    const totalBotPageViews   = botPageViewCountData?.pageViewCount ?? 0;
    const topVendor           = vendorStats[0]?.key ?? '—';
    const topArtistName       = topArtists[0]?.artistName ?? '—';
    const tileValue = (loading: boolean, value: string) => (loading ? '—' : value);

    const activityCounts: Record<string, number> = Object.fromEntries(
        (activityData?.activityStats ?? []).map((s: ClickStat) => [s.key, s.count]),
    );
    const collectionStats = relabel(collectionData?.activityStats ?? [], COLLECTION_FIELD_LABELS);
    const orderKindStats  = relabel(orderKindData?.activityStats ?? [], ORDER_KIND_LABELS);
    const socialCounts: Record<string, number> = Object.fromEntries(
        (socialData?.socialStats ?? []).map((s: ClickStat) => [s.key, s.count]),
    );
    const photoKindStats = relabel(photoKindData?.activityStats ?? [], PHOTO_KIND_LABELS);
    const outcomeStats: ClickStat[] = SOCIAL_OUTCOMES
        .map(({ key, label }) => ({ key: label, count: socialCounts[key] ?? 0 }))
        .filter((s) => s.count > 0);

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

                {/* Stat tiles */}
                <Box sx={styles.tiles}>
                    <StatTile label="Page loads"      value={tileValue(pageViewCountLoading, compact(totalPageViews))} />
                    <StatTile label="Bot page loads"  value={tileValue(botPageViewCountLoading, compact(totalBotPageViews))} />
                    <StatTile label="Outbound clicks" value={tileValue(platformLoading, compact(totalOutboundClicks))} />
                    <StatTile label="Price clicks"    value={tileValue(vendorLoading, compact(totalPriceClicks))} />
                    <StatTile label="Top vendor"      value={tileValue(vendorLoading, topVendor)} text />
                    <StatTile label="Top artist"      value={tileValue(artistLoading, topArtistName)} text />
                </Box>

                {/* User activity */}
                <MonoLabel tone="accent" size={12} tracking="wide" sx={styles.sectionLabel}>
                    User activity
                </MonoLabel>
                <Box sx={styles.activityTiles}>
                    {ACTIVITY_TILES.map(({ key, label }) => (
                        <StatTile key={key} label={label} value={tileValue(activityLoading, compact(activityCounts[key] ?? 0))} />
                    ))}
                </Box>

                <Box sx={styles.stack}>
                    <TimeseriesPanel
                        title="Daily page loads"
                        note="Every page navigation on the site, logged first-party (independent of Google Analytics/cookie consent). Known bots and crawlers are excluded here and in the other page-load stats; they're counted separately under Bot page loads. Loads from before bot filtering was added can't be classified and are included."
                        data={pageViewTimeseries}
                        loading={pageViewTimeseriesLoading}
                    />
                    <TimeseriesPanel
                        title="Daily clicks"
                        note="Price-comparison vendor clicks plus outbound artist link clicks (social, store, etc.), combined."
                        data={timeseries}
                        loading={timeseriesLoading}
                    />

                    <Panel
                        title="Unique visitors by month"
                        note="Distinct browsers per Pacific calendar month, via an anonymous id (hashed IP + user agent) that resets monthly. No cookies; counts start from when tracking was added."
                    >
                        {visitorsLoading ? (
                            <Box sx={styles.noData}>Loading…</Box>
                        ) : monthlyVisitors.length === 0 ? (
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
                                    {monthlyVisitors.map(({ month, uniqueVisitors, pageViews }) => (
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

                    <Box sx={styles.threeUp}>
                        <BarList title="Top pages by loads"    stats={topPages}      loading={topPagesLoading} />
                        <BarList title="Price clicks by vendor" stats={vendorStats}   loading={vendorLoading} />
                        <BarList title="Outbound by platform"   stats={platformStats} loading={platformLoading} />
                    </Box>

                    <BarList title="Price clicks by placement · vendor" stats={placementStats} loading={placementLoading} />

                    <Box sx={styles.twoUp}>
                        <BarList title="Cards collected by type"   stats={collectionStats} loading={collectionLoading} />
                        <BarList title="Tracker orders by kind"    stats={orderKindStats}  loading={orderKindLoading} />
                    </Box>

                    <Box sx={styles.twoUp}>
                        <BarList
                            title="Going now · upcoming shows"
                            stats={goingNowData?.eventAttendanceStats ?? []}
                            loading={goingNowLoading}
                        />
                        <BarList
                            title="Shows marked going in range"
                            stats={goingMarksData?.activityStats ?? []}
                            loading={goingMarksLoading}
                        />
                    </Box>

                    <Box component="section" aria-labelledby="analytics-social">
                        <MonoLabel component="h2" id="analytics-social" tone="accent" size={12} tracking="wide" sx={styles.sectionLabel}>
                            Social
                        </MonoLabel>
                        <Box component="p" sx={styles.socialNote}>
                            Usernames, collection photos and public collection pages. The first row counts what happened in the range; the second is how things stand now. These counters don't record who did what.
                        </Box>
                        <Box sx={styles.activityTiles}>
                            {SOCIAL_TILES.map(({ key, label }) => (
                                <StatTile key={key} label={label} value={tileValue(socialLoading, compact(socialCounts[key] ?? 0))} />
                            ))}
                        </Box>
                        <Box sx={styles.activityTiles}>
                            {SOCIAL_TOTAL_TILES.map(({ key, label }) => (
                                <StatTile key={key} label={label} value={tileValue(socialLoading, compact(socialCounts[key] ?? 0))} />
                            ))}
                        </Box>
                        <Box sx={styles.twoUp}>
                            <BarList title="Photos uploaded by type" stats={photoKindStats} loading={photoKindLoading} />
                            <BarList title="Reviews and collection switches" stats={outcomeStats} loading={socialLoading} />
                        </Box>
                    </Box>

                    <Panel title="Top artists by clicks">
                        {artistLoading ? (
                            <Box sx={styles.noData}>Loading…</Box>
                        ) : topArtists.length === 0 ? (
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
                                    {topArtists.map(({ artistName, count }, i) => (
                                        <tr key={artistName}>
                                            <td className="rank">{i + 1}</td>
                                            <td>
                                                <Link to={`/artist/${encodeURIComponent(artistName)}`}>
                                                    {artistName}
                                                </Link>
                                            </td>
                                            <td className="num">{count.toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Box>
                        )}
                    </Panel>
                </Box>

            </Box>
        </Box>
    );
}
