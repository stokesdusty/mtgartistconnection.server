import { Box, Container, Typography, Breadcrumbs, Link, Paper } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { CaretRight } from "@phosphor-icons/react";
import { contentPageStyles } from "../../styles/content-page-styles";
import { colors, themeColors, spacing } from "../../styles/design-tokens";
import { usePageTitle } from "../../hooks/usePageTitle";
import PageMeta from "../shared/PageMeta";

const PrivacyPolicy = () => {
  usePageTitle("Privacy Policy");

  return (
    <Box sx={contentPageStyles.container}>
      <PageMeta
        title="Privacy Policy"
        description="Read the MtG Artist Connection privacy policy to understand how we collect, use, and protect your personal information."
        path="/privacypolicy"
      />
      <Container maxWidth="lg">
        <Paper elevation={0} sx={contentPageStyles.wrapper}>
          <Breadcrumbs
            separator={<CaretRight size={16} />}
            sx={{
              marginBottom: spacing.xl,
              '& .MuiBreadcrumbs-separator': {
                color: themeColors.text.primary,
              },
              '& a': {
                color: colors.primary.main,
                textDecoration: 'none',
                '&:hover': {
                  textDecoration: 'underline',
                },
              },
            }}
          >
            <Link component={RouterLink} to="/">
              Home
            </Link>
            <Typography sx={{ color: themeColors.text.primary }}>Privacy Policy</Typography>
          </Breadcrumbs>

          <Typography variant="h1" sx={contentPageStyles.pageTitle}>
            Privacy Policy
          </Typography>

          <Typography sx={{
            fontSize: '0.9rem',
            color: colors.text.secondary,
            marginBottom: spacing.xxl,
            textAlign: 'center'
          }}>
            Last Updated: December 31, 2026
          </Typography>

          <Typography sx={contentPageStyles.paragraph}>
            At MtG Artist Connection, we respect your privacy and are committed to protecting your personal data. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Information We Collect
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            We may collect several types of information from and about users of our website, including:
          </Typography>
          <Box component="ul" sx={{ paddingLeft: spacing.xxl, marginBottom: spacing.lg, '& li': { marginBottom: spacing.sm, color: colors.text.secondary, lineHeight: 1.6 } }}>
            <li>Your email address, which you give us when you create an account. We don't ask for your real name. If you created your account before we stopped asking, we still have the name you gave then, but it isn't shown to anyone, including you.</li>
            <li>Usage information about your activity on our website</li>
            <li>A public username you choose, and the signing events you mark that you're going to, including which of those events your username is shown for</li>
            <li>Photos of your cards that you choose to upload, with the details you add to them (the card, whether it's signed, altered or an artist proof, where it was signed or who made it, a note, the artists it's linked to, who can see it, and the folder and order you put it in)</li>
            <li>Whether your public collection page is on, and the short bio you choose to show on it</li>
            <li>Likes and comments you leave on public collections and their photos</li>
            <li>Notifications we keep for you about likes and comments on your own public collection</li>
            <li>Reports you send us about a public collection or photo, with the reason you give</li>
            <li>Signing reports you choose to submit about artists' prices. These are linked to your account so you can manage them and so we can prevent abuse, but they are shown publicly without your name or any other identifying information</li>
            <li>Device information including your IP address, browser type, and operating system</li>
            <li>Usage data collected via Google Analytics, including pages visited, time on site, and general geographic region — this data is aggregated and not linked to your identity</li>
          </Box>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Usernames and Event Attendance
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            You choose a public username when you create an account (or later, in Settings). It is separate from your email address, which we never show to other users. When you mark that you're going to a signing event, other people only see how many people are going, not who.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            When you mark that you're going to an event, your username is shown to other signed-in users who have also marked that they're going to that event. Nobody else can see it, including people who are not signed in, and it is no longer shown once the event has ended. This is on by default. You can turn it off for all events in Settings, or hide your name for a single event. If your public collection page is on, your username in that list links to it, with the number of photos on it.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            To stop showing your username for an event, open the event's Attendees tab and choose "Hide my name", or unmark "I'm going". To stop showing it for every event, turn off "Show my username to others going to the same events" in Settings. You can change your username in Settings once every 30 days.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            When you ask to join a group order, its organizer sees your username, and your Discord name if you add one. An organizer can also add someone without an account as a guest, using a name and Discord name the organizer enters. Our admins see the email address and username of a group order's organizer, and of anyone who reports an order.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Card Photos
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            When you upload a photo of a card, we store:
          </Typography>
          <Box component="ul" sx={{ paddingLeft: spacing.xxl, marginBottom: spacing.lg, '& li': { marginBottom: spacing.sm, color: colors.text.secondary, lineHeight: 1.6 } }}>
            <li>The photo</li>
            <li>The card's details: its name, set and collector number, the artist credited on the card, and the artists on our site it's linked to</li>
            <li>Whether it's a signed card, an altered card or an artist proof, where it was signed or who altered or painted it, and any note you add</li>
            <li>Who can see it, whether it has been approved, and the reason if it was declined</li>
            <li>The folder you put it in, if any, and where it sits in the order you choose</li>
          </Box>
          <Typography sx={contentPageStyles.paragraph}>
            Photos are linked to your account, and are shown to other people only with your username. We don't keep the file you upload. We resize it and save a new copy without the location data, camera details and other information stored in the original file.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Photos are kept in private storage. If you choose "Only me", nobody else can see the photo on the site and it is not sent for review. If you choose "Anyone", it needs approval first: our admins see the photo, its details and your username so they can review it, and nobody else can see it until it's approved. Once it's approved, and while your public collection page is on (see below), we keep a public copy, and the photo and its details are shown on the site with your username. While the page is off, approved photos aren't shown to anyone else and have no public copy. Your email address and other account details are never shown with a photo.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            If an admin declines a photo, or later removes one that was approved, you'll see the reason on the Your collection page. Changing an approved photo takes it off public pages until it has been approved again.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            To delete a photo, open Your collection, find it under Your photos and choose Delete. This removes the photo, its details and any public copy. To stop sharing a photo but keep it, choose Edit and change "Who can see it?" to "Only me", which removes its public copy. Public copies already loaded by browsers or our content delivery network may still be shown for up to an hour. To enforce upload limits, we keep a record of when you uploaded each photo for 2 days.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            When you search for a card on the photo form, your browser sends what you type to Scryfall, a third-party Magic: The Gathering card database, which also receives your IP address. We don't send Scryfall your name, email address or any other account details.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Public Collection Page
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Your public collection page is off unless you turn it on, under Public collection on the Your collection page, and you need a username first. While it's on, anyone can see it at www.mtgartistconnection.com/u/your-username, including people who don't have an account. It shows your username, your bio if you add one, how many approved photos you have of each kind, your approved photos with their details in the order you choose, and the names of your folders that have approved photos in them. It also shows how many people have liked the page and each photo, and the comments people leave (see below). Your approved photos are also shown on the pages of the artists they're linked to. While it's on, your page is also listed at www.mtgartistconnection.com/collections, which anyone can see, with your username, bio, number of approved photos and the first one in your order.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Your bio can be up to 240 characters and can't include emails, phone numbers, addresses or links. When you use Copy link, you get www.mtgartistconnection.com/c/your-username. If you share that link somewhere like Discord, the preview shows your username, your bio, your photo counts and the first approved photo in your order. The cards you track on Your collection, such as signed cards and your wishlist, aren't shown on your public page.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Turning the page off hides it, removes your photos from artists' pages and deletes their public copies. Copies already loaded by browsers or our content delivery network may still be shown for up to an hour, and link previews for up to a minute.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Likes, Comments and Notifications
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            If you're signed in, you can like a public collection page or any photo on it, and leave comments. Comments need a username. We store your account, what you liked or commented on, your comment, and when.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Anyone who can see the page, including people who aren't signed in, can see how many likes the page and each photo have, and can read the comments, each shown with its author's username and when it was posted. We don't show who liked something, except to the page's owner (see below). Comments can be up to 500 characters and can't include emails, phone numbers, addresses or links.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            You can remove a comment you wrote, and you can remove any comment on your own page or photos. Our admins can remove any comment. To take back a like, select it again. Comments and likes are only shown while the page is public; turning the page off hides them, and turning it back on shows them again. Deleting a photo deletes its likes and comments. Removing a comment deletes it.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            When someone likes or comments on your page or one of your photos, we keep a notification for you, shown under the bell at the top of the site. It shows the usernames of the people who liked or commented (your own activity is left out) and which photo it was about. Only you can see your notifications. Taking back a like removes it from a notification you haven't read yet, and removing a comment removes it from any notification. Notifications are deleted 90 days after the last activity on them. Unless you turn off "Likes and comments on your public collection" in Settings, the ones you haven't read yet are also listed in your daily update email, with the same usernames; we record when each was emailed so it isn't sent twice.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Reports
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            If you're signed in, you can report a public collection page or one of its photos. We store your account, what you reported, the reason you give, when you sent it, and when an admin dealt with it and which admin. Our admins see your username with the report. The owner of the page isn't told who reported it. We keep reports after they're dealt with, so we can see repeated problems.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            How We Use Your Information
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            We use the information we collect about you for various purposes, including:
          </Typography>
          <Box component="ul" sx={{ paddingLeft: spacing.xxl, marginBottom: spacing.lg, '& li': { marginBottom: spacing.sm, color: colors.text.secondary, lineHeight: 1.6 } }}>
            <li>Providing and maintaining our website</li>
            <li>Improving our website and user experience</li>
            <li>Sending you a daily email with updates about artists, signing events, new artists and activity on your collection. These are on when you create an account; you can turn any of them off in Settings or with the unsubscribe link in each email</li>
            <li>Analyzing usage patterns and trends</li>
            <li>Complying with legal obligations</li>
          </Box>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Disclosure of Your Information
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            We may disclose your personal information in the following circumstances:
          </Typography>
          <Box component="ul" sx={{ paddingLeft: spacing.xxl, marginBottom: spacing.lg, '& li': { marginBottom: spacing.sm, color: colors.text.secondary, lineHeight: 1.6 } }}>
            <li>To our service providers and partners who help us operate our website</li>
            <li>To comply with legal obligations</li>
            <li>To protect our rights, privacy, safety, or property</li>
            <li>In connection with a business transfer or acquisition</li>
          </Box>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Data Security
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            We implement appropriate security measures to protect your personal information from unauthorized access, alteration, disclosure, or destruction. However, no method of transmission over the internet or electronic storage is 100% secure, so we cannot guarantee absolute security.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Your Privacy Rights
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Depending on your location, you may have certain rights regarding your personal information, including:
          </Typography>
          <Box component="ul" sx={{ paddingLeft: spacing.xxl, marginBottom: spacing.lg, '& li': { marginBottom: spacing.sm, color: colors.text.secondary, lineHeight: 1.6 } }}>
            <li>The right to access your personal data</li>
            <li>The right to correct inaccurate information</li>
            <li>The right to request deletion of your data</li>
            <li>The right to object to or restrict processing of your data</li>
            <li>The right to data portability</li>
          </Box>
          <Typography sx={contentPageStyles.paragraph}>
            To exercise these rights, please contact us using the information provided below.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Third-Party Links
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Our website may contain links to third-party websites that are not operated by us. We have no control over and assume no responsibility for the content, privacy policies, or practices of any third-party websites. We encourage you to review the privacy policy of every site you visit.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Children's Privacy
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Our website is not intended for children under the age of 13, and we do not knowingly collect personal information from children under 13. If you are a parent or guardian and believe your child has provided us with personal information, please contact us immediately.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Changes to Our Privacy Policy
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last Updated" date at the top. You are advised to review this Privacy Policy periodically for any changes.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            Contact Us
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            If you have any questions about this Privacy Policy, please contact us at:
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Email: mtgartistconnection@gmail.com
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            MtG Artist Connection<br />
            Federal Way, WA 98023 
          </Typography>
        </Paper>
      </Container>
    </Box>
  );
};

export default PrivacyPolicy;