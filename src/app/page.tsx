import { redirect } from "next/navigation";
import { MAIN_EVENT_SLUG } from "@/config/defaultEvent";

export default function Home() {
  redirect(`/e/${MAIN_EVENT_SLUG}`);
}
