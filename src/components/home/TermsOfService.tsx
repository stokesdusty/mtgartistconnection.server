import { Box, Container, Typography, Breadcrumbs, Link, Paper } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { CaretRight } from "@phosphor-icons/react";
import { contentPageStyles } from "../../styles/content-page-styles";
import { colors, themeColors, spacing } from "../../styles/design-tokens";
import { usePageTitle } from "../../hooks/usePageTitle";
import PageMeta from "../shared/PageMeta";

const TermsOfService = () => {
  usePageTitle("Terms of Service");

  return (
    <Box sx={contentPageStyles.container}>
      <PageMeta
        title="Terms of Service"
        description="Read the MtG Artist Connection terms of service that govern your use of our website and community features."
        path="/termsofservice"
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
            <Typography sx={{ color: themeColors.text.primary }}>Terms of Service</Typography>
          </Breadcrumbs>

          <Typography variant="h1" sx={contentPageStyles.pageTitle}>
            Terms of Service
          </Typography>

          <Typography sx={{
            fontSize: '0.9rem',
            color: colors.text.secondary,
            marginBottom: spacing.xxl,
            textAlign: 'center'
          }}>
            Last Updated: December 28, 2026
          </Typography>

          <Typography sx={contentPageStyles.paragraph}>
            Welcome to MtG Artist Connection. Please read these Terms of Service ("Terms") carefully as they contain important information about your legal rights, remedies, and obligations. By accessing or using MtG Artist Connection, you agree to comply with and be bound by these Terms.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            1. Acceptance of Terms
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            By accessing or using our website, you agree to these Terms and our Privacy Policy. If you do not agree to these Terms, you may not access or use our website.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            2. Changes to Terms
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            We reserve the right to modify these Terms at any time. We will provide notice of any material changes by updating the "Last Updated" date at the top of these Terms. Your continued use of the website following such changes constitutes your acceptance of the modified Terms.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            3. Accessing the Website
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            We reserve the right to withdraw or modify the website, and any service or material we provide on the website, in our sole discretion without notice. We will not be liable if, for any reason, all or any part of the website is unavailable at any time or for any period.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            4. Intellectual Property Rights
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            The website and its entire contents, features, and functionality (including but not limited to all information, software, text, displays, images, video, and audio, and the design, selection, and arrangement thereof), are owned by MtG Artist Connection, its licensors, or other providers of such material and are protected by copyright, trademark, patent, trade secret, and other intellectual property or proprietary rights laws.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Magic: The Gathering and its respective properties are owned by Wizards of the Coast. MtG Artist Connection is not affiliated with, endorsed, sponsored, or approved by Wizards of the Coast. This website is for informational purposes only.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            5. Prohibited Uses
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            You may use the website only for lawful purposes and in accordance with these Terms. You agree not to use the website:
          </Typography>
          <Box component="ul" sx={{ paddingLeft: spacing.xxl, marginBottom: spacing.lg, '& li': { marginBottom: spacing.sm, color: colors.text.secondary, lineHeight: 1.6 } }}>
            <li>In any way that violates any applicable federal, state, local, or international law or regulation</li>
            <li>To transmit, or procure the sending of, any advertising or promotional material, including any "junk mail," "chain letter," "spam," or any other similar solicitation</li>
            <li>To impersonate or attempt to impersonate MtG Artist Connection, an employee, another user, or any other person or entity</li>
            <li>To engage in any other conduct that restricts or inhibits anyone's use or enjoyment of the website, or which may harm MtG Artist Connection or users of the website</li>
          </Box>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            6. Artist Profiles and Submitted Content
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Artists may submit profiles, images, contact information, and other materials to be listed on our website. Any content you submit will be considered non-confidential and non-proprietary. By submitting content, you grant MtG Artist Connection a non-exclusive, royalty-free, perpetual right to display and distribute such content on the website. You represent that you own or have the necessary rights to all content you submit.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Registered users may submit signing reports describing what an artist charged for signatures and related services. You agree that your reports reflect your own first-hand experience and are accurate to the best of your knowledge, and that they will not include personal contact details, private information about any person, or statements you know to be false. Signing reports are shown publicly without your name. We may review, edit, decline to publish, or remove any report at our discretion, including at the request of the artist it describes. Reported prices are provided for general information only and are not confirmed by the artists or by MtG Artist Connection.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Registered users may upload photos of cards in their collection, such as signed cards, altered cards and painted artist proofs ("collection photos"). You may only upload a photo that you own or have permission to post. If someone else altered or painted the card, you must credit them when you upload it. Collection photos must also meet the Content Standards in Section 8.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            If you choose to share a photo with "Anyone", our admins review it before anyone else can see it. We may decline any photo, or remove a photo we have already approved, at our discretion. When we do, we show you the reason on the Your collection page. A photo you keep to "Only me" is not sent for review and is not shown to other users.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            The perpetual license above does not apply to collection photos. You keep ownership of your photos. By uploading one, you give MtG Artist Connection a non-exclusive, royalty-free license to store it for you, resize it and remove the information stored in the file, show it to our admins for review if you choose to share it, and, once it is approved and while your public collection page is on, show it on the website, including on your collection page, on the pages of the artists it's linked to and in previews of your collection page's link. We will not use your collection photos for anything else. This license ends when you delete the photo. If you make a photo private ("Only me"), our right to show it publicly ends and we keep it only so that you can see it. In either case we remove the public copy at the time, but copies already stored by browsers or our content delivery network may still be shown for up to an hour.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            If you are an artist, or anyone else, and want a collection photo removed (for example, because it shows your work without permission), use "Report this photo" on it, or contact us as described in Section 9.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            You can turn on a public collection page, which anyone can see, including people without an account. Your bio on it must meet the Content Standards in Section 8 and must not include emails, phone numbers, addresses or links.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Signed-in users can report a public collection page or photo to us. Only send a report if you believe it breaks these Terms, and describe the problem honestly. We may act on a report, or not, at our discretion, and we don't tell the page's owner who reported it.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            7. Group Orders
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            Group orders let one user (the organizer) take other users' (participants') cards to a signing event. MtG Artist Connection provides tools to organize these arrangements and keep a record of them, but is not a party to any group order. Every arrangement, payment, and shipment is solely between the organizer and the participants. We do not hold, transfer, or guarantee any money, cards, or other items, and prices, balances, and payments shown on the website are records entered by users, not confirmed by us. Discord names shown on the website are entered by users and are not verified.
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            By joining a group order, you accept that order's terms as set by its organizer and agree that MtG Artist Connection is not responsible for any loss, damage, delay, or dispute arising from it. By organizing a group order, you agree to describe your terms and prices honestly, to take reasonable care of participants' cards, and to use participants' information only to run the order. We may disable or remove any group order at our discretion, for example after reports of misconduct. You can report a group order to us from its page using "Report this order."
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            8. Content Standards
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            User contributions must comply with all applicable laws and regulations. Without limiting the foregoing, user contributions must not:
          </Typography>
          <Box component="ul" sx={{ paddingLeft: spacing.xxl, marginBottom: spacing.lg, '& li': { marginBottom: spacing.sm, color: colors.text.secondary, lineHeight: 1.6 } }}>
            <li>Contain any defamatory, obscene, indecent, abusive, offensive, harassing, violent, hateful, inflammatory, or otherwise objectionable material</li>
            <li>Infringe any patent, trademark, trade secret, copyright, or other intellectual property rights of any party</li>
            <li>Impersonate any person, or misrepresent your identity or affiliation with any person or organization</li>
            <li>Contain any material that could constitute or encourage conduct that would be considered a criminal offense, give rise to civil liability, or otherwise violate any law</li>
          </Box>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            9. Copyright Infringement
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            If you believe that any content on our website violates your copyright, please contact us directly at mtgartistconnection@gmail.com with details of the alleged infringement. It is our policy to promptly investigate and, where appropriate, remove infringing content.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            10. Limitation of Liability
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            To the fullest extent provided by law, in no event will MtG Artist Connection, its affiliates, or their licensors, service providers, employees, agents, officers, or directors be liable for damages of any kind, under any legal theory, arising out of or in connection with your use, or inability to use, the website, including any direct, indirect, special, incidental, consequential, or punitive damages.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            11. Indemnification
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            You agree to defend, indemnify, and hold harmless MtG Artist Connection, its affiliates, licensors, and service providers, and its and their respective officers, directors, employees, contractors, agents, licensors, suppliers, successors, and assigns from and against any claims, liabilities, damages, judgments, awards, losses, costs, expenses, or fees (including reasonable attorneys' fees) arising out of or relating to your violation of these Terms or your use of the website.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            12. Governing Law and Jurisdiction
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            These Terms shall be governed by and construed in accordance with the laws of the State of Washington, without giving effect to any principles of conflicts of law. Any legal action or proceeding relating to your access to, or use of, the website or these Terms shall be instituted in a state or federal court in Washington.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            13. Waiver and Severability
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            No waiver by MtG Artist Connection of any term or condition set out in these Terms shall be deemed a further or continuing waiver of such term or condition or a waiver of any other term or condition, and any failure of MtG Artist Connection to assert a right or provision under these Terms shall not constitute a waiver of such right or provision.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            14. Entire Agreement
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            These Terms and our Privacy Policy constitute the sole and entire agreement between you and MtG Artist Connection regarding the website and supersede all prior and contemporaneous understandings, agreements, representations, and warranties, both written and oral, regarding the website.
          </Typography>

          <Typography variant="h2" sx={contentPageStyles.sectionTitle}>
            15. Contact Information
          </Typography>
          <Typography sx={contentPageStyles.paragraph}>
            If you have any questions about these Terms, please contact us at:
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

export default TermsOfService;