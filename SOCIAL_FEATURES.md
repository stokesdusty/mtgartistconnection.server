# Social features

## Rules
- Usernames: 3-24 characters, lowercase letters, digits and underscores, unique. Chosen by
  the user, never copied from their name, email or Discord name. Reserve admin, support,
  moderator, staff, wizards, mtgartistconnection and similar.
  - New accounts choose one at signup. Existing accounts have none until they turn on
    event name sharing or a public collection; the API refuses both without a username.
  - Unique index is partial (only documents that have a username).
  - A username can be changed at most once every 30 days. Picking the first one (at signup
    or later) doesn't start the wait, so a typo can be fixed straight away; saving the same
    name again doesn't count as a change. `me.usernameChangeableAt` says when the next
    change is allowed (null if now).
- Attendee names: on by default. Marking "I'm going" (newly, to an event that hasn't
  ended) adds the event to sharedEvents if the user has a username and
  `shareNameWhenGoing` isn't false (missing counts as on). Choosing a first username shares
  the events already marked. "Hide my name" removes one event and stays hidden if they tap
  "going" again; unmarking and re-marking shares it again. The Settings switch
  (setShareNameWhenGoing) on: shares every event they're going to; off: clears
  sharedEvents and stops automatic sharing (single events can still be shared by hand).
  Only signed-in people who marked "I'm going" to that event can see names. Everyone else
  sees only the count. Unmarking "I'm going" turns name sharing off. Once the event has
  ended, no names are returned.
  - "Ended" means from 00:00 UTC two days after the event's endDate (endDate has no time
    zone, so this is after the end date everywhere).
  - setEventAttendance(attending: false) also removes the event from sharedEvents.
  - The client always fetches attendee lists fresh (network-only) and never keeps them in
    the persisted Apollo cache.
- Photo kinds: signed, altered, painted_ap.
- Photo status: private (only the owner), pending, approved, rejected. Every photo that
  other people could see needs admin approval first. There are no trusted users who skip it.
- Changing an approved photo's image or details, or making a private photo public, sets it
  to pending and takes it off public pages until it's approved again.
- Private, pending and rejected images must never have a public URL.
  - Every photo is stored in a separate private bucket (S3_PRIVATE_BUCKET: all public
    access blocked, no CloudFront). The owner and admins see it through signed URLs that
    work for 10 minutes. With no S3_PRIVATE_BUCKET, uploads are refused; there is never a
    fallback to the public bucket.
  - Only approval copies the image to the public bucket, under a new random key
    (collection-photos/<uuid>.jpg) with Cache-Control max-age=3600. Leaving the approved
    state, deleting the photo, or (Part 3) the collection going private deletes the public
    copy; the 1-hour cache means it stops being served soon after, with no CDN invalidation.
  - `npm run dev:local` stores photos in a gitignored .local-photos/ folder instead; that
    mode refuses to run in production.
- Uploads: the frontend shrinks photos to fit the 1 MB request limit, which stays as it is
  for non-admins. The server decodes the real bytes (sharp), accepts only PNG, JPEG and WebP
  up to 40 million pixels, applies the EXIF rotation, resizes to at most 1400px on the long
  side and saves a JPEG with no metadata, so location data is always removed.
- Artists: the photo form has an artist search box over the site's own artists. The user
  picks one or more (for "A & B" cards); it is pre-filled from the card's Scryfall artist
  when that matches name, scryfall_name or alternate_names. Photos store artistIds; admins
  can correct them during review.
- Public collections are off by default. A public page shows only the username, bio,
  approved photos and, if the owner opts in, their card checklist. Never the account name,
  email, Discord name, user id or events.
  - Card checklist (the /yourcards data): off by default, its own setting, only shown while
    the collection is public. Shows signed, foil-signed, artist proof and foil AP cards,
    with wishlist cards listed separately. No approval needed (no images).
- Approved photos also appear on the card artist's page, but only while the owner's
  collection is public.
- Private data is enforced by the API, not just hidden in the UI.

## Limits
- Photo uploads (new photos and replaced images): 20 per user per day; at most 300 photos per
  user.
- reportCollection: 10 per user per day; one open report per reporter per collection or
  photo.
- Username changes: once every 30 days.
- Comments: 50 per user per day, up to 500 characters, no contact details.
- publicCollection and eventAttendees: 120 per IP per minute.

## API
New on `me` (UserType): username, usernameChangeableAt, bio, collectionPublic,
checklistPublic, sharedEvents.

Part 1
- signup gains username: String! (validated as above)
- mutation setUsername(username: String!): UserType
- mutation setEventNameSharing(eventId: ID!, sharing: Boolean!): UserType
- query eventAttendees(eventId: ID!): { total, sharedCount,
    attendees { username isMe publicPhotoCount } }
  publicPhotoCount is null unless that person's collection is public.

Part 2
- PhotoInput: kind, scryfallId, cardName, artistName, artistIds, set, collectorNumber,
  creditName, signedAt, note, isPublic
  (artistName is Scryfall's text; artistIds is what links the photo to artist pages)
- CollectionPhotoType: id, version, the PhotoInput fields, status, rejectionReason,
  imageUrl, width, height, createdAt
- mutation addCollectionPhoto(input: PhotoInput!, base64Data: String!): CollectionPhotoType
- mutation updateCollectionPhoto(id: ID!, input: PhotoInput!, base64Data: String):
    CollectionPhotoType
- mutation deleteCollectionPhoto(id: ID!): MutationResponseType
- query myCollectionPhotos: [CollectionPhotoType]
- artistNames also returns id, scryfall_name and alternate_names, so the photo form can
  match a printing's Scryfall artist to ours (only queries that ask for them get them).
- admin query pendingCollectionPhotos(limit: Int): photos plus submitterUsername and
  submitterApprovedCount
- admin query pendingCollectionPhotoCount: Int
- admin mutation reviewCollectionPhoto(id: ID!, version: Int!, status: String!,
    rejectionReason: String, artistIds: [ID!]): MutationResponseType
  - Oldest pending first. Private photos never appear and can never be approved.
  - Applies only if version still matches what the admin saw; otherwise "This photo
    changed. Reload and look again."
  - approved: pending only. Copies to the public bucket first; a failed copy leaves it
    pending; if the photo changed during the copy, the copy is deleted.
  - rejected: pending, or approved (a take-down, which deletes the public copy). Needs a
    reason of up to 280 characters, which the owner sees.
  - Records reviewedBy and reviewedAt.

Part 3
- mutation setCollectionProfile(bio: String, isPublic: Boolean!, showChecklist: Boolean!):
    UserType
- query publicCollection(username: String!, kind: String, folder: ID, offset: Int, limit: Int):
    { username, bio, counts { signed altered painted_ap }, total, folders { id name count },
      photos, hasMore, checklist }
  checklist is null unless the owner turned it on; otherwise
  { owned [card + signedNonfoil signedFoil artistProof artistProofFoil], wishlist [card] }
  counts are for the chosen folder; total is the whole collection. folders lists only
  folders with approved photos. A folder that's gone shows the whole collection.
  Photos are in the owner's order (below).

Folders and order (after Part 3)
- Folders live on the user (photoFolders, in order): up to 30, names up to 40 characters,
  unique ignoring case, no contact details (they show on the public page).
- query myPhotoFolders; mutations createPhotoFolder(name), renamePhotoFolder(id, name),
  deletePhotoFolder(id) (its photos stay, in no folder), movePhotosToFolder(ids, folderId)
  (null for none), reorderCollectionPhotos(ids) (every photo, first to last).
- A photo's folderId and position aren't details: changing them never sends it back to
  review. Photos without a position (never ordered, or added since) come first, newest
  first, then the rest by position. The Discord preview uses the first photo.
- Large or compact tiles on Your photos and public pages, remembered per device
  (localStorage mtgac-photo-size).
- query artistCollectionPhotos(artistId: ID!, limit: Int): approved photos with the
  owner's username
- mutation reportCollection(username: String!, photoId: ID, reason: String!):
    MutationResponseType
- admin query collectionReports and admin mutation resolveCollectionReport(id: ID!)
- Shared link: www.mtgartistconnection.com/c/<username>. An Amplify rewrite (above the
  catch-all, like /join/<token>) sends it to the API's /share/collection/<username>, which
  serves the Discord preview and forwards to the site page at /u/<username>.
- Approved photos only have a public copy while the owner's collection is public: approval
  copies only then, turning the collection on copies approved photos, and turning it off
  deletes the copies. Public queries also check the setting.

## Likes and comments
- Signed-in members can like a public collection and any photo in it (one like each), and
  comment on either. Anyone can read comments and see counts; comments show the author's
  username, so commenting needs one.
- A comment can be removed by its author, the collection's owner or an admin, even after the
  collection goes private. Deleting a photo deletes its likes and comments.
- Everything goes through publicOwner(): a collection that's off shows and takes none.
- query collectionComments(username, photoId, offset): { comments { id username body
  createdAt canDelete } hasMore }, 50 a page, oldest first
- mutations likeCollection(username, photoId, liked): { likeCount likedByMe },
  addCollectionComment(username, photoId, body), deleteCollectionComment(id)
- publicCollection, and each of its photos, has likeCount, commentCount and likedByMe.
  Artist pages show neither.
- query publicCollectionPhoto(username, photoId): one public photo with its counts, for
  /u/<username>?photo=<id> links to a photo that isn't on the first page.

## Notifications
- In-app only. The owner gets one for each new like (not re-likes) and comment on their
  collection or a photo; never for their own. While unread, activity on the same thing is
  grouped into one ("bob and 2 others liked your photo"); once read, new activity starts a
  new one. Kept 90 days after the last activity (TTL index).
- Taking back a like removes it from an unread notification; removing a comment removes it
  from any notification (and the notification, if nothing's left). Deleting a photo deletes
  its notifications.
- query myNotifications(offset): { username unreadCount hasMore notifications { id type
  photoId cardName actors actorCount read updatedAt } }, 30 a page, newest activity first
- query unreadNotificationCount (0 signed out); mutation markNotificationsRead(ids) marks
  them all when ids is left out, and returns how many are still unread.
- Site: a bell in the header with the unread count (polled every 2 minutes and on each page
  change) linking to /notifications, which marks them all read when opened.

## Also
- Update the privacy policy (PrivacyPolicy.tsx) for usernames, public collections,
  photos, checklists and attendee names.
