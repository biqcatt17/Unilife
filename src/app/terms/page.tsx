import LegalPage from "@/components/legal/LegalPage";

export const metadata = {
  title: "Terms of Service | UniLife",
  description: "Terms for using the UniLife student productivity platform.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="December 30, 2026" version="Version 2026-12-30">
      <section>
        <h2>1. About UniLife</h2>
        <p>UniLife is a student productivity and life-management service. It includes tools for organizing courses, tasks, timetables, notes, study sessions, attendance, events, grades, and personal budgets. Features can change over time and may not be available in every location or on every device.</p>
      </section>
      <section>
        <h2>2. Eligibility and your account</h2>
        <p>Use UniLife only if you are legally able to agree to these Terms where you live. If local law requires a parent or guardian to approve your use, obtain that approval first. UniLife is designed for students and is not directed to children under 13; the service does not currently perform age verification.</p>
        <p>Provide accurate account information, keep your sign-in credentials private, and tell us promptly if you believe someone accessed your account without permission. You are responsible for activity carried out through your account, subject to applicable law.</p>
      </section>
      <section>
        <h2>3. Acceptable use</h2>
        <p>Use the service lawfully and respectfully. Do not attempt to access another person’s account or private data, interfere with the service, bypass access controls, upload malicious content, misuse class or event tools, or use UniLife to harass, defraud, or harm others. Do not submit information you are not authorized to share.</p>
      </section>
      <section>
        <h2>4. Your content</h2>
        <p>You keep your rights in content you create, such as notes, tasks, schedules, grades, and expense records. You give UniLife the limited permission needed to store, process, back up, and display that content to you and, where a feature requires it, to the classmates or administrators you choose to interact with. This permission ends when the relevant content is deleted, subject to technical backup and legal retention limits described in the Privacy Policy.</p>
        <p>Do not upload content that violates another person’s rights or that you do not have permission to use.</p>
      </section>
      <section>
        <h2>5. Academic tools and schedule analysis</h2>
        <p>UniLife is an organizational aid, not an academic authority. Check timetables, attendance, grades, calculations, and deadlines against official sources. You remain responsible for your academic work and decisions.</p>
        <p>The current schedule-analysis feature can send a timetable image you choose to submit to OpenRouter and the model provider selected for processing. AI-generated course details may be incomplete or incorrect. Review and correct results before relying on them. A general AI assistant is planned but is not currently represented as an active feature in this version.</p>
      </section>
      <section>
        <h2>6. Notifications</h2>
        <p>If you enable push notifications, UniLife stores a push token and may send reminders about tasks. You can turn notifications off in your account settings or browser/device settings. Delivery depends on your device, browser, network, and notification provider.</p>
      </section>
      <section>
        <h2>7. Fees and intellectual property</h2>
        <p>Some features are available through UniLife Plus, a recurring subscription currently listed at $3.49 USD per month. The final price, currency, and any applicable taxes are shown at checkout before you confirm payment. Paddle processes payments for UniLife. By completing checkout, you authorize recurring charges at the displayed interval until you cancel.</p>
        <p>You can cancel from the UniLife Plus page. Cancellation stops future renewals, and access normally continues through the paid billing period. Refund requests are reviewed case by case under our <a href="/refunds">Refund Policy</a>. Nothing in these Terms limits consumer rights that cannot legally be waived.</p>
        <p>UniLife and its service materials are protected by applicable intellectual-property laws. These Terms do not transfer ownership of the service to you. Third-party services and content remain subject to their own terms.</p>
      </section>
      <section>
        <h2>8. Availability, changes, and suspension</h2>
        <p>We may update, pause, or discontinue features to maintain or improve the service. We do not promise uninterrupted availability or that every feature will remain unchanged. We may restrict or suspend access when reasonably necessary to protect users, the service, or comply with law. Where practical, we will explain the reason and provide a way to contact support.</p>
      </section>
      <section>
        <h2>9. Account closure</h2>
        <p>You can download a copy of your account data or request account deletion through the account controls. Deleting an account removes the account and user-owned records handled by the deletion workflow. Shared class records and provider backups may be treated as described in the Privacy Policy. Class representatives who manage a class must contact support to arrange a handover before deletion.</p>
      </section>
      <section>
        <h2>10. Disclaimers and liability</h2>
        <p>To the extent permitted by law, UniLife is provided on an “as available” basis, without guarantees that it will meet every requirement or that stored information will always be error-free. Nothing in these Terms removes consumer rights or other protections that cannot legally be excluded.</p>
        <p>To the extent permitted by law, UniLife is not responsible for indirect or consequential loss arising from use of the service. Any liability limit applies only as far as the law allows and does not exclude liability that cannot legally be excluded.</p>
      </section>
      <section>
        <h2>11. Changes and applicable law</h2>
        <p>We may revise these Terms and will update the date and version shown above. If a material change requires renewed agreement, we will ask you to agree before continuing to use the affected feature.</p>
        <p>UniLife has not selected a governing-law jurisdiction or exclusive dispute venue in this version of the Terms. Mandatory rights and rules that apply where you live are not waived. Contact us first so we can try to resolve concerns informally.</p>
      </section>
      <section>
        <h2>12. Contact</h2>
        <p>For support or questions about these Terms, email <a href="mailto:unilife.support.admin@gmail.com">unilife.support.admin@gmail.com</a>.</p>
      </section>
    </LegalPage>
  );
}
