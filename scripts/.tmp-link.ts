import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const { data, error } = await svc.auth.admin.generateLink({ type: "magiclink", email: process.argv[2] });
if (error) { console.error("erro", error.code); process.exit(1); }
writeFileSync(process.argv[3], data.properties.hashed_token); console.log("token ok");
