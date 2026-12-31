import { gql } from "@apollo/client";

export const GET_ARTIST_NAMES = gql`
    {
        artistNames {
            name
            filename
        }
    }
`;

export const GET_ARTISTS_PAGE = gql`
    query artistsPage($offset: Int, $limit: Int) {
        artistsPage(offset: $offset, limit: $limit) {
            artists {
                name
                filename
            }
            total
        }
    }
`;

export const GET_ARTIST_FILTER_FLAGS = gql`
    {
        artistFilterFlags {
            name
            flags
            location
            alternate_names
            filename
            addedAt
        }
    }
`;

export const GET_ARTIST_BY_NAME = gql`
    query artistByName($name:String!){
        artistByName(name:$name){
            id
            name
            alternate_names
            scryfall_name
            email
            artistProofs
            facebook
            haveSignature
            instagram
            signing
            patreon
            signingComment
            twitter
            url
            youtube
            mountainmage
            markssignatureservice
            filename
            artstation
            location
            bluesky
            omalink
            artistNote
            artistNoteUpdatedAt
            isVerified
            inprnt
            signatureExamples { id imageUrl label }
        }
    }
`;

export const GET_SIGNINGEVENTS = gql`
    query {
        signingEvent {
            id
            name
            city
            startDate
            endDate
            url
        }
    }
`;

export const GET_ARTISTSBYEVENTID = gql`
    query mapArtistToEventByEventId($eventId:String!){
        mapArtistToEventByEventId(eventId:$eventId){
            artistName
        }
    }
`;

// How many users have marked this event "I'm going".
export const GET_EVENT_GOING_COUNT = gql`
    query eventGoingCount($eventId: String!) {
        eventGoingCount(eventId: $eventId)
    }
`;

// "I'm going" counts for many events at once; key is the event id.
export const GET_EVENT_GOING_COUNTS = gql`
    query eventGoingCounts($eventIds: [String!]!) {
        eventGoingCounts(eventIds: $eventIds) {
            key
            count
        }
    }
`;

// Our artists credited in a set (null if the set isn't indexed yet).
export const GET_ARTISTS_BY_SET = gql`
    query artistsBySet($code: String!) {
        artistsBySet(code: $code)
    }
`;

export const GET_ARTISTS_BY_EVENT_IDS = gql`
    query artistsByEventIds($eventIds: [String!]!) {
        artistsByEventIds(eventIds: $eventIds) {
            eventId
            artistName
        }
    }
`;

export const GET_CARD_PRICES = gql`
    query cardPricesByCards($cards: [CardLookupInput!]!) {
        cardPricesByCards(cards: $cards) {
            id
            name
            set_code
            number
            price_cents_nm
            price_cents_lp_plus
            price_cents
            price_cents_foil
            url
        }
    }
`;

export const GET_CARDKINGDOM_PRICES = gql`
    query cardKingdomPricesByNames($names: [String!]!) {
        cardKingdomPricesByNames(names: $names) {
            id
            name
            edition
            condition
            foil
            price
            url
            scryfallId
        }
    }
`;

export const GET_CARDKINGDOM_PRICES_BY_SCRYFALL_IDS = gql`
    query cardKingdomPricesByScryfallIds($scryfallIds: [String!]!) {
        cardKingdomPricesByScryfallIds(scryfallIds: $scryfallIds) {
            id
            name
            edition
            condition
            foil
            price
            url
            scryfallId
        }
    }
`;

// TCGplayer's naming for products (by TCGplayer product ID), for Mass Entry lines.
export const GET_TCGPLAYER_PRODUCTS = gql`
    query tcgplayerProducts($ids: [Int!]!) {
        tcgplayerProducts(ids: $ids) {
            productId
            name
            setCode
            number
        }
    }
`;

export const GET_CURRENT_USER = gql`
    query {
        me {
            id
            email
            role
            emailPreferences {
                siteUpdates
                artistUpdates
                localSigningEvents
                newArtistNotifications
                allArtistUpdates
                collectionActivity
            }
            followedArtists
            monitoredStates
            attendingEvents
            discordName
            username
            usernameChangeableAt
            shareNameWhenGoing
        }
    }
`;

// The signed-in user's username and the events they show it for.
export const GET_MY_EVENT_SHARING = gql`
    query myEventSharing {
        me {
            id
            username
            sharedEvents
        }
    }
`;

// Who's going to an event. Only answered for signed-in users who are going themselves.
// Fetch with fetchPolicy "no-cache": other people's usernames must not end up in the
// Apollo cache, which is saved to localStorage.
export const GET_EVENT_ATTENDEES = gql`
    query eventAttendees($eventId: ID!) {
        eventAttendees(eventId: $eventId) {
            total
            sharedCount
            attendees {
                username
                isMe
                publicPhotoCount
            }
        }
    }
`;

// Kept apart from GET_CURRENT_USER so the header can ask for just these.
export const GET_MY_ARTIST_ACCESS = gql`
    query myArtistAccess {
        me {
            id
            isVerifiedArtist
            artistId
        }
    }
`;

export const ARTIST_DASHBOARD_FIELDS = `
    id
    name
    email
    url
    facebook
    instagram
    twitter
    patreon
    youtube
    artstation
    bluesky
    omalink
    inprnt
    location
    signing
    artistProofs
    artistNote
    artistNoteUpdatedAt
    signatureExamples { id imageUrl label }
`;

export const GET_ARTIST_DASHBOARD = gql`
    query artistDashboard($artistId: ID) {
        artistDashboard(artistId: $artistId) {
            ${ARTIST_DASHBOARD_FIELDS}
        }
    }
`;

export const GET_ARTIST_EDIT_LOG = gql`
    query artistEditLog($artistId: ID!) {
        artistEditLog(artistId: $artistId) {
            id
            byAdmin
            createdAt
            changes {
                field
            }
        }
    }
`;

export const GET_ARTIST_BY_ID = gql`
    query artistById($id: ID!) {
        artistById(id: $id) {
            id
            name
            email
            artistProofs
            facebook
            instagram
            twitter
            patreon
            youtube
            artstation
            bluesky
            signing
            signingComment
            haveSignature
            url
            location
            filename
            mountainmage
            markssignatureservice
            omalink
            inprnt
            scryfall_name
            signatureExamples { id imageUrl label }
        }
    }
`;

export const GET_ARTIST_POSTS = gql`
    query artistPosts($isReviewed: Boolean, $limit: Int) {
        artistPosts(isReviewed: $isReviewed, limit: $limit) {
            id
            artistId
            artistName
            platform
            externalPostId
            content
            postUrl
            postDate
            fetchedAt
            isReviewed
        }
    }
`;

export const GET_NEWS_REVIEWS = gql`
    query newsReviews($isReviewed: Boolean, $isPublished: Boolean, $limit: Int) {
        newsReviews(isReviewed: $isReviewed, isPublished: $isPublished, limit: $limit) {
            id
            artistPostId
            artistId
            artistName
            artistIds
            artistNames
            title
            content
            summary
            sourcePostUrl
            imageUrl
            generatedAt
            isReviewed
            isPublished
            publishedAt
        }
    }
`;

export const GET_NEWS_REVIEW = gql`
    query newsReview($id: ID!) {
        newsReview(id: $id) {
            id
            artistPostId
            artistId
            artistName
            artistIds
            artistNames
            title
            content
            summary
            sourcePostUrl
            imageUrl
            generatedAt
            isReviewed
            isPublished
            publishedAt
        }
    }
`;

export const GET_USER_CARD_COLLECTION = gql`
    query userCardCollection($scryfallIds: [String!]!) {
        userCardCollection(scryfallIds: $scryfallIds) {
            id
            scryfallId
            cardName
            set
            collectorNumber
            signedNonfoil
            signedFoil
            wishlistSigned
            artistProof
            artistProofFoil
        }
    }
`;

export const GET_MY_CARD_COLLECTION = gql`
    query {
        myCardCollection {
            id
            scryfallId
            cardName
            artistName
            set
            collectorNumber
            signedNonfoil
            signedFoil
            wishlistSigned
            artistProof
            artistProofFoil
        }
    }
`;

export const GET_SIGNING_BATCHES = gql`
    query {
        signingBatches {
            id
            batchId
            name
            createdAt
            archived
            expanded
            sortOrder
            rows {
                rowId
                cardName
                quantity
                set
                foil
                owner
                artist
                signatureType
                sigNotes
                pricePerSig
                paymentStatus
                status
                signingMethod
                signingMethodLabel
                outboundTracking
                inboundTracking
            }
        }
    }
`;

export const GET_NEWS_REVIEWS_BY_ARTIST = gql`
    query newsReviewsByArtist($artistName: String!, $limit: Int) {
        newsReviewsByArtist(artistName: $artistName, limit: $limit) {
            id
            artistPostId
            artistId
            artistName
            artistIds
            artistNames
            title
            content
            summary
            sourcePostUrl
            imageUrl
            generatedAt
            isReviewed
            isPublished
            publishedAt
        }
    }
`;

export const GET_CLICK_STATS = gql`
    query clickStats($range: String, $groupBy: String!) {
        clickStats(range: $range, groupBy: $groupBy) {
            key
            count
        }
    }
`;

export const GET_TOP_ARTISTS_BY_CLICKS = gql`
    query topArtistsByClicks($range: String, $limit: Int) {
        topArtistsByClicks(range: $range, limit: $limit) {
            artistName
            artistId
            count
        }
    }
`;

export const GET_CLICK_TIMESERIES = gql`
    query clickTimeseries($range: String) {
        clickTimeseries(range: $range) {
            date
            count
        }
    }
`;

export const GET_PAGE_VIEW_COUNT = gql`
    query pageViewCount($range: String, $bots: Boolean) {
        pageViewCount(range: $range, bots: $bots)
    }
`;

export const GET_PAGE_VIEW_TIMESERIES = gql`
    query pageViewTimeseries($range: String) {
        pageViewTimeseries(range: $range) {
            date
            count
        }
    }
`;

export const GET_UNIQUE_VISITORS_BY_MONTH = gql`
    query uniqueVisitorsByMonth($months: Int) {
        uniqueVisitorsByMonth(months: $months) {
            month
            uniqueVisitors
            pageViews
        }
    }
`;

export const GET_TOP_PAGES_BY_VIEWS = gql`
    query topPagesByViews($range: String, $limit: Int) {
        topPagesByViews(range: $range, limit: $limit) {
            key
            count
        }
    }
`;

// Admin only: current "I'm going" headcount per upcoming event.
export const GET_EVENT_ATTENDANCE_STATS = gql`
    query eventAttendanceStats {
        eventAttendanceStats {
            key
            count
        }
    }
`;

// Admin: the social features (usernames, photos, public collections). "total_" keys ignore the range.
export const GET_SOCIAL_STATS = gql`
    query socialStats($range: String) {
        socialStats(range: $range) {
            key
            count
        }
    }
`;

// Admin: the daily updates email. Keys are "daily_email_sent", "section:<name>",
// "unsubscribed:<kind>" (in the range) and "subscribers:<setting>" (now).
export const GET_EMAIL_STATS = gql`
    query emailStats($range: String) {
        emailStats(range: $range) {
            key
            count
        }
    }
`;

export const GET_ACTIVITY_STATS = gql`
    query activityStats($range: String, $type: String) {
        activityStats(range: $range, type: $type) {
            key
            count
        }
    }
`;

const SIGNING_REPORT_FIELDS = `
    id
    artistName
    signedOn
    method
    pricePerSig
    priceSingleColor
    priceShadow
    priceFancy
    freeCount
    perPersonLimit
    extras { kind price }
    turnaroundWeeks
    eventId
    serviceName
    note
`;

export const GET_SIGNING_REPORT_SUMMARY = gql`
    query signingReportSummary($artistName: String!) {
        signingReportSummary(artistName: $artistName) {
            count
            medianPrice
            minPrice
            maxPrice
            latestSignedOn
            byMethod { method count medianPrice }
        }
    }
`;

export const GET_RECENT_SIGNING_REPORTS = gql`
    query recentSigningReports($artistName: String!, $limit: Int) {
        recentSigningReports(artistName: $artistName, limit: $limit) {
            ${SIGNING_REPORT_FIELDS}
        }
    }
`;

export const GET_PENDING_SIGNING_REPORTS = gql`
    query pendingSigningReports($limit: Int) {
        pendingSigningReports(limit: $limit) {
            ${SIGNING_REPORT_FIELDS}
            createdAt
            submitterUsername
            submitterApprovedCount
            artistMedianPrice
        }
    }
`;

export const GET_MY_SIGNING_REPORTS = gql`
    query mySigningReports {
        mySigningReports {
            ${SIGNING_REPORT_FIELDS}
            status
            rejectionReason
            createdAt
        }
    }
`;

// ─── Group orders ───────────────────────────────────────────────────────────

const GROUP_ORDER_FIELDS = `
            id
            name
            status
            paymentTiming
            paymentDue
            disabled
            disabledReason
            eventId
            event { id name city startDate endDate }
            organizerDiscordName
            publicTerms
            cutoff
            maxCardsPerParticipant
            participantFee
            returnOptions { id label price }
            signatureTypes { id label }
            artists { name cap used remaining prices { signatureTypeId price } }
`;

// Group order cards. The price comes from the order's grid (artist + signature type).
const GROUP_ORDER_ROW_FIELDS = `rowId cardName quantity set foil artist signatureTypeId sigNotes owner participantId status notSignedReason receivedQuantity`;

const GROUP_ORDER_PARTICIPANT_FIELDS = `
            id
            isGuest
            displayName
            discordName
            status
            cardCount
            createdAt
            readyToShipAt
            sheetChanged
            inboundTracking
            receivedAt
            mismatchCount
            returnOptionId
            returnTracking
            notesToOrganizer
            emailOptOut
            payments { id amount note source createdAt confirmedAt }
            customItems { id label artistName quantity price status note }
            balance { cardsTotal customItemsTotal fee returnShipping pendingCount due confirmedPaid reportedPaid remaining status }
`;

// Shared with the organizer mutations so every change refreshes the cached order.
export const ORGANIZER_GROUP_ORDER_FIELDS = `
            ${GROUP_ORDER_FIELDS}
            savedStatus
            organizerEmailOptOut
            inviteToken
            privateInstructions
            rows { ${GROUP_ORDER_ROW_FIELDS} }
            participants { ${GROUP_ORDER_PARTICIPANT_FIELDS} }
`;

export const PARTICIPANT_GROUP_ORDER_FIELDS = `
            ${GROUP_ORDER_FIELDS}
            privateInstructions
            rows { ${GROUP_ORDER_ROW_FIELDS} }
            me { ${GROUP_ORDER_PARTICIPANT_FIELDS} }
`;

export const GET_GROUP_ORDER_INVITE = gql`
    query groupOrderByInvite($token: String!) {
        groupOrderByInvite(token: $token) {
            ${GROUP_ORDER_FIELDS}
            viewerStatus
        }
    }
`;

export const GET_ORGANIZED_GROUP_ORDER = gql`
    query organizedGroupOrder($orderId: ID!) {
        organizedGroupOrder(orderId: $orderId) {
            ${ORGANIZER_GROUP_ORDER_FIELDS}
        }
    }
`;

export const GET_MY_GROUP_ORDER = gql`
    query myGroupOrder($orderId: ID!) {
        myGroupOrder(orderId: $orderId) {
            ${PARTICIPANT_GROUP_ORDER_FIELDS}
        }
    }
`;

// The Signing Tracker's "Group orders" section: orders you run and orders you've joined.
export const GET_GROUP_ORDER_LISTS = gql`
    query groupOrderLists {
        organizedGroupOrders {
            id
            name
            status
            event { id name startDate endDate }
            participants { id status }
        }
        myGroupOrders {
            id
            name
            status
            organizerDiscordName
            event { id name startDate endDate }
            me { id status }
        }
    }
`;

export const GET_MY_DISCORD_NAME = gql`
    query myDiscordName {
        me {
            id
            discordName
            username
        }
    }
`;

// Admin review of group orders: reports, and disabling.
export const ADMIN_GROUP_ORDER_FIELDS = `
            id name status createdAt organizerUsername organizerEmail organizerDiscordName inviteToken
            participantCount cardCount openReportCount disabled disabledReason
            reports { id reason reporterUsername reporterEmail createdAt resolvedAt }
`;

export const GET_ADMIN_GROUP_ORDERS = gql`
    query adminGroupOrders($reportedOnly: Boolean) {
        adminGroupOrders(reportedOnly: $reportedOnly) {
            ${ADMIN_GROUP_ORDER_FIELDS}
        }
    }
`;

// Our artists, with what's needed to match a Scryfall printing's artist to them.
export const GET_ARTISTS_FOR_MATCHING = gql`
    query artistsForMatching {
        artistNames {
            id
            name
            scryfall_name
            alternate_names
        }
    }
`;

export const GET_MY_USERNAME = gql`
    query myUsername {
        me {
            id
            username
        }
    }
`;

// imageUrl is a signed link that works for 10 minutes: always fetch with "no-cache".
export const COLLECTION_PHOTO_FIELDS = `
    id version kind scryfallId cardName artistName artistIds set collectorNumber
    creditName signedAt note isPublic status rejectionReason imageUrl width height createdAt folderId
`;

export const GET_MY_PHOTO_FOLDERS = gql`
    query myPhotoFolders {
        myPhotoFolders { id name }
    }
`;

export const GET_MY_COLLECTION_PHOTOS = gql`
    query myCollectionPhotos {
        myCollectionPhotos { ${COLLECTION_PHOTO_FIELDS} }
    }
`;

// Admin review queue. Signed image links expire after 10 minutes: always "no-cache".
export const GET_PENDING_COLLECTION_PHOTOS = gql`
    query pendingCollectionPhotos($limit: Int) {
        pendingCollectionPhotos(limit: $limit) {
            ${COLLECTION_PHOTO_FIELDS}
            submitterUsername
            submitterApprovedCount
        }
    }
`;

// Admin: what's waiting for review, for the counts in the account menu.
export const GET_ADMIN_REVIEW_COUNTS = gql`
    query adminReviewCounts {
        pendingCollectionPhotoCount
        pendingSigningReportCount
    }
`;

// ─── Public collections (SOCIAL_FEATURES.md, Part 3) ─────────────────────────
// Public photo links go through the CDN and don't expire, so these can be cached.
export const PUBLIC_PHOTO_FIELDS = `
    id kind cardName artistName artistIds set collectorNumber creditName signedAt note imageUrl width height createdAt
`;

export const GET_PUBLIC_COLLECTION = gql`
    query publicCollection($username: String!, $kind: String, $folder: ID, $offset: Int, $limit: Int) {
        publicCollection(username: $username, kind: $kind, folder: $folder, offset: $offset, limit: $limit) {
            username
            bio
            counts { signed altered painted_ap }
            total
            folders { id name count }
            likeCount
            commentCount
            likedByMe
            hasMore
            photos { ${PUBLIC_PHOTO_FIELDS} likeCount commentCount likedByMe }
        }
    }
`;

// One photo of a public collection, for links straight to it. Works signed out.
export const GET_PUBLIC_COLLECTION_PHOTO = gql`
    query publicCollectionPhoto($username: String!, $photoId: ID!) {
        publicCollectionPhoto(username: $username, photoId: $photoId) { ${PUBLIC_PHOTO_FIELDS} likeCount commentCount likedByMe }
    }
`;

// Likes and comments on your public collection, newest first.
export const GET_MY_NOTIFICATIONS = gql`
    query myNotifications($offset: Int) {
        myNotifications(offset: $offset) {
            username
            unreadCount
            hasMore
            notifications { id type photoId cardName actors actorCount read updatedAt }
        }
    }
`;

// The number on the bell in the header.
export const GET_UNREAD_NOTIFICATION_COUNT = gql`
    query unreadNotificationCount {
        unreadNotificationCount
    }
`;

// A comment thread on a public collection (no photoId) or one of its photos, oldest first. Works signed out.
export const GET_COLLECTION_COMMENTS = gql`
    query collectionComments($username: String!, $photoId: ID, $offset: Int) {
        collectionComments(username: $username, photoId: $photoId, offset: $offset) {
            hasMore
            comments { id username body createdAt canDelete }
        }
    }
`;

// The directory of public collections, by username. Works signed out.
export const GET_PUBLIC_COLLECTIONS = gql`
    query publicCollections($offset: Int, $limit: Int) {
        publicCollections(offset: $offset, limit: $limit) {
            hasMore
            collections { username bio photoCount coverUrl coverWidth coverHeight }
        }
    }
`;

export const GET_ARTIST_COLLECTION_PHOTOS = gql`
    query artistCollectionPhotos($artistId: ID!, $limit: Int) {
        artistCollectionPhotos(artistId: $artistId, limit: $limit) {
            id kind cardName creditName signedAt imageUrl width height username
        }
    }
`;

// The Your collection panel: the settings, plus whether there's a username to share.
export const GET_MY_COLLECTION_PROFILE = gql`
    query myCollectionProfile {
        me {
            id
            username
            bio
            collectionPublic
            checklistPublic
        }
    }
`;

// Admin. The photo is the admin view with a signed link: always "no-cache".
export const GET_COLLECTION_REPORTS = gql`
    query collectionReports {
        collectionReports {
            id
            username
            photoId
            reason
            reporterUsername
            createdAt
            photo { id version kind cardName status imageUrl }
        }
    }
`;
