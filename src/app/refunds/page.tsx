import LegalPage from "@/components/legal/LegalPage";

export const metadata = {
  title: "Refund Policy | UniLife",
  description: "How UniLife reviews refund requests for UniLife Plus subscriptions.",
};

export default function RefundsPage() {
  return (
    <LegalPage title="Refund Policy" updated="December 30, 2026" version="Policy 2026-12-30">
      <section>
        <h2>1. UniLife Plus subscriptions</h2>
        <p>UniLife Plus is a recurring subscription. The price, billing interval, and any applicable taxes are shown during checkout before you confirm a purchase. You can cancel future renewals from the UniLife Plus page. Unless required otherwise by applicable law, cancellation does not automatically refund a charge already made, and access normally remains available through the end of the paid billing period.</p>
      </section>
      <section>
        <h2>2. Requesting a refund</h2>
        <p>We review refund requests individually. Contact <a href="mailto:unilife.support.admin@gmail.com">unilife.support.admin@gmail.com</a> from the email address associated with your UniLife account. Include the account email, the date and amount of the charge, and the Paddle transaction or invoice reference if available. Do not include your full payment card number or security code.</p>
        <p>We consider the circumstances of the request, whether the subscription was used, and any applicable consumer protection requirements. Submitting a request does not guarantee that it will be approved. We will reply to the email address you provide.</p>
      </section>
      <section>
        <h2>3. Approved refunds and billing support</h2>
        <p>Approved refunds are sent to the original payment method through Paddle. The time for the refund to appear depends on the payment provider and financial institution. For payment method updates or invoices, use the billing controls on the UniLife Plus page. If a charge appears unauthorized, contact us promptly and consider contacting your payment provider.</p>
      </section>
      <section>
        <h2>4. Your legal rights</h2>
        <p>This policy does not limit any refund, cancellation, or other consumer rights that apply to you and cannot legally be waived. If this policy conflicts with a mandatory right under applicable law, that right applies.</p>
      </section>
      <section>
        <h2>5. Changes and contact</h2>
        <p>We may update this policy as the service or applicable requirements change. The current version and update date appear above. Questions about a charge or refund request can be sent to <a href="mailto:unilife.support.admin@gmail.com">unilife.support.admin@gmail.com</a>.</p>
      </section>
    </LegalPage>
  );
}
