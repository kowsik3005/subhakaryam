import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { PageHead } from "../../layout/Shell";
import { EnquiryList } from "./Enquiries";

/** Its own page now, so new requests are one tap from the menu instead of a tab inside Clients. */
export default function EnquiriesPage() {
  const { db } = useStore();
  const fresh = list(db, "enquiries").filter((e) => e.status === "new").length;
  return (
    <div className="pb-8">
      <PageHead title="Enquiries" sub={fresh ? `${fresh} new ${fresh === 1 ? "request is" : "requests are"} waiting for a call back.` : "Everyone who asked about an event, from the website, calls, WhatsApp and Instagram."} />
      <EnquiryList />
    </div>
  );
}
