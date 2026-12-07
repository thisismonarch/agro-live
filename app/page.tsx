import { redirect } from "next/navigation";

/** "/" opens the dashboard; signed-out visitors are sent on to /login by the app shell. */
export default function Home() {
  redirect("/overview");
}
