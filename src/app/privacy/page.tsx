import LegalPage from "@/components/legal/LegalPage";

export const metadata = {
  title: "Privacy Policy | UniLife",
  description: "How UniLife handles student account and productivity data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 30, 2026" version="Notice 2026-12-30">
      <section>
        <h2>1. Who this notice covers</h2>
        <p>This notice describes data handling visible in the UniLife application source as of December 30, 2026. The service is stated to be hosted on Vercel. We cannot inspect production Firebase, Vercel, Google Analytics, or provider-retention settings from this repository, so those deployment details are called out below for verification. This notice is not legal advice or a certification of compliance.</p>
      </section>
      <section>
        <h2>2. Information handled by UniLife</h2>
        <ul>
          <li><strong>Account information:</strong> Firebase Authentication account identifiers, email, display name, and sign-in provider data. Student profiles may also contain username, phone number, student ID, role, class membership, monthly budget, avatar reference, and notification tokens.</li>
          <li><strong>Student content:</strong> courses and enrollments, timetable details, tasks, attendance, events and RSVPs, grades, study logs, focus notes, expenses, and budget information.</li>
          <li><strong>Class and administration records:</strong> class membership, class details, announcements, and class-representative applications and decisions.</li>
          <li><strong>Avatar files:</strong> profile images uploaded to Firebase Storage at a UID-scoped path. Older profile records may contain Firebase download URLs; these URLs can act as bearer links while valid.</li>
          <li><strong>Notification data:</strong> if browser notifications are enabled, a Firebase Cloud Messaging token is stored on the user profile and used to send task reminders.</li>
          <li><strong>Subscription records:</strong> if you purchase UniLife Plus, Paddle processes checkout and payment details. UniLife stores subscription status, billing dates, and Paddle customer and subscription identifiers; card details are handled by Paddle.</li>
          <li><strong>Technical information:</strong> Firebase Authentication and hosting providers may process device, network, diagnostic, and request information needed to operate and secure the service. The application also uses browser storage required by Firebase Authentication; the exact persistence behavior depends on the Firebase SDK and browser.</li>
        </ul>
      </section>
      <section>
        <h2>3. Timetable analysis and AI processing</h2>
        <p>If you choose timetable analysis, the image file you submit and an instruction asking for course details are sent from the UniLife server to OpenRouter. The configured model choices include Google Gemma and NVIDIA Nemotron model identifiers routed through OpenRouter. The image may itself show names, class information, or other personal data, so submit only an image you are permitted to share.</p>
        <p>OpenRouter may route a request to the provider operating the selected model. The application source does not establish which downstream provider will process a particular request, its retention period, or whether its terms permit training use. Those settings and provider terms must be checked before making stronger claims.</p>
        <p>If you connect UniLife to ChatGPT, the UniLife MCP tools send the data requested by ChatGPT from your account to OpenAI so ChatGPT can answer. The current tools are read-only and cover your profile name and email, courses, tasks, grades, study activity, saved study plan, attendance, and expenses. UniLife requires you to sign in and approve this access. ChatGPT receives data when it calls a tool; connecting does not automatically upload your entire account. OpenAI's processing and retention of information received by ChatGPT are governed by OpenAI's terms and settings, which UniLife does not control.</p>
      </section>
      <section>
        <h2>4. Purposes and legal bases</h2>
        <p>Information is used to create and secure accounts, provide the requested student tools, save and display user content, support class and event features, send reminders when enabled, respond to support requests, prevent abuse, and maintain the service. Depending on your location, applicable legal bases may include providing a service you request, legitimate interests in security and service operation, legal obligations, or consent where required. The appropriate basis can depend on the feature and jurisdiction; this notice does not claim one universal legal basis.</p>
      </section>
      <section>
        <h2>5. Service providers and sharing</h2>
        <p>UniLife uses Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase Cloud Messaging, and Firebase Admin SDK services. Paddle processes UniLife Plus checkouts and subscription payments. Timetable images are sent to OpenRouter for model processing as described above. If you choose to connect ChatGPT, requested data from the listed UniLife tools is shared with OpenAI to provide ChatGPT responses. The site is stated to be hosted on Vercel, which may process service and request data.</p>
        <p>No Vercel Analytics, Google Analytics, or Firebase Analytics initialization was found in the application source inspected for this release. Production dashboard settings and any scripts injected outside this repository have not been verified. Google services are used for Firebase and optional Google sign-in; this does not by itself establish that Google Analytics is active. Analytics and hosting settings must be confirmed in the Firebase and Vercel consoles.</p>
        <p>Data may be shared with providers needed to operate these features, with administrators where class tools require it, or when disclosure is required to protect rights, safety, or comply with law. We do not claim that data is never shared. Provider locations and international transfer safeguards depend on the project’s configured regions and provider terms, which need deployment-side review.</p>
      </section>
      <section>
        <h2>6. Cookies, analytics, and notifications</h2>
        <p>The source inspected does not include a dedicated analytics SDK or an analytics consent banner. Firebase Authentication may use browser storage to maintain a sign-in session. Vercel may also process operational logs. If optional analytics are enabled in production or added later, the applicable consent requirements and controls must be reviewed for the regions served before tracking begins.</p>
        <p>Push reminders use browser notification permission and a Firebase Cloud Messaging token. You can turn notifications off in the account settings, which removes the stored token from your profile, or revoke permission in browser or device settings.</p>
      </section>
      <section>
        <h2>7. Retention and deletion</h2>
        <p>Account and student records are retained while the account is active or as needed to provide the service. You can request a JSON export or account deletion through the account controls or by emailing support. Deletion removes the Firebase Authentication account, the profile, user-owned Firestore records, consent records, and the avatar file handled by the deletion workflow.</p>
        <p>Shared records needed by other students are not deleted just because one user leaves. A class representative who manages a class must contact support for a class handover before account deletion can complete. Provider backups, operational logs, or legally required records may remain for periods set by the relevant provider or law; exact backup windows have not been verified.</p>
      </section>
      <section>
        <h2>8. Security</h2>
        <p>The application uses Firebase Authentication, server-side token verification, Firebase Admin operations, and UID-scoped avatar paths. Security rules and server controls are being maintained in the codebase, but no system can guarantee complete security. Production rule deployment and Firebase/Vercel configuration must be checked separately. Do not send passwords or authentication tokens to support.</p>
      </section>
      <section>
        <h2>9. Your choices and privacy rights</h2>
        <p>Depending on where you live, you may have rights to access, correct, export, delete, or restrict certain processing, and to object or withdraw consent where processing relies on consent. You can revoke UniLife's ChatGPT access from the Connections page or disconnect UniLife in ChatGPT. Revocation prevents future tool access; it does not delete information already sent to OpenAI. You can update profile details, use the export and deletion controls, turn off browser notifications, or contact <a href="mailto:unilife.support.admin@gmail.com">unilife.support.admin@gmail.com</a> to make a privacy request. We may need to verify account ownership before acting.</p>
      </section>
      <section>
        <h2>10. Younger users</h2>
        <p>UniLife is designed for university students and is not directed to children under 13. The application does not currently verify age. If you believe a child provided personal information in a way that is not permitted in their location, contact support so the issue can be reviewed.</p>
      </section>
      <section>
        <h2>11. Changes and contact</h2>
        <p>We may update this notice as the service or its providers change. The current version and update date appear above. Material changes will be communicated through the service where appropriate.</p>
        <p>Website: <a href="https://unilife.live">https://unilife.live</a>. Privacy and support: <a href="mailto:unilife.support.admin@gmail.com">unilife.support.admin@gmail.com</a>.</p>
      </section>
    </LegalPage>
  );
}
