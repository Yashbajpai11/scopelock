# ScopeLock ko live kaise karna hai

Tumhe code edit karne, database tables banane ya alag MCP server deploy karne ki zaroorat nahi hai. App, backend aur MCP ek hi Vercel project mein hain.

## 1. Vercel pe deploy karo

1. ZIP extract karo. GitHub pe ek blank private repo banao. **Upload files** se project ka content upload karke commit karo. Repo kholte hi `package.json`, `app` aur `lib` dikhne chahiye. ZIP ko directly upload mat karna.
2. [Vercel](https://vercel.com/new) mein **Add New → Project** se repo import karo. Framework **Next.js**, Node **24.x** aur baaki defaults rakho. **Deploy** karo.
3. Vercel project mein **Storage → Create Database** ya **Browse Marketplace** se **Neon Postgres** select karo. Apne plan aur usage limits check karke database create karo. **Connect Project** se isi project ke **Production** environment ko connect karo. Agar Neon already connected hai toh dobara banane ki zaroorat nahi.
4. **Settings → Environment Variables** mein confirm karo ki `DATABASE_URL` ya `POSTGRES_URL` dikh raha hai. Agar prefix laga hai, Neon ka pooled Postgres connection string **Production** mein `DATABASE_URL` ke naam se save karo. Is secret ko GitHub, Claude ya video mein mat dikhana.
5. **Deployments → latest production deployment → ⋯ → Redeploy**. Ab production URL incognito mein kholo. First save pe tables automatically banengi. **Save draft** dabao, page reload karo aur check karo ki same request ID aur details aa rahi hain.

## 2. Apne Claude mein connector add karo

1. Public production app pe **Claude setup → Copy URL** dabao. URL ka format `https://your-app.vercel.app/api/mcp` hoga. Localhost aur private Cloud preview se remote Claude connection kaam nahi karega.
2. [Claude](https://claude.ai) mein **Customize → Connectors → + → Add custom connector** kholo. Kuch versions mein Connectors Settings mein hai. Naam **ScopeLock** rakho, copied URL paste karo aur save karo. ScopeLock mein login ya API key nahi chahiye.
3. New chat mein ScopeLock enable karo. App ke **Claude setup → Copy prompt** se sample prompt paste karo. Jab Claude permission maange, `create_change_request` allow karo. Agar custom connector ka option missing hai toh account ya workspace permission check karo.

## 3. Do minute ka demo

1. Claude se mila **private edit link** kholo. Agency ke paas 4 reels ka package tha, 4 deliver ho chuki hain, aur client ne ek aur reel maangi hai.
2. ₹3,000 ko ₹2,500 karo. **Save draft** dabao. Private link apne paas rakho. Agar **Check the agreed scope** aaye, agreement verify karke confirm karo.
3. **Generate approval link → Copy link** dabao. Client ke liye sirf ye wala link hai. Isko incognito ya phone pe kholo.
4. ₹2,500 aur delivery date verify karo. **Approve additional work → Confirm approval** dabao. Agency tab pe wapas aao. Status aur IST time dikhega. Page reload karke dikhao ki decision save hai.
5. Decline test karna hai toh naya draft banao. Pending fee badalne ke liye **Withdraw link** dabao, edit karo aur naya link bhejo. Purana link band ho jayega.

## 4. Volopay ko kya bhejna hai

Email wale form mein 24 hours ke andar ye teen cheezein submit karo.

- **Video link** — maximum 5 minutes. 45s founder intro, 30s best work with proof, 60s customer problem aur Claude akela kyun enough nahi hai, 120s live demo, 45s running cost, pricing, first 100 customers aur year 1 / year 3 plan.
- **Live app** — public production homepage. Login required nahi hai. Private edit link submit mat karna.
- **MCP URL** — production URL ke end mein `/api/mcp` aur upar wale connection steps. App ka **Claude setup** button prompt bhi deta hai.

**Demo safety** — Sample data use karo. Jiske paas private edit link hai woh draft access kar sakta hai. Jiske paas client link hai woh pehla decision record kar sakta hai. Identity verify nahi hoti. Approval ka matlab payment receive hona nahi hai.

Agar MCP URL ko direct browser mein kholke HTTP 405 dikhe toh ye expected hai. Claude us URL pe POST karta hai. Real check Claude chat se draft banana hai. Vercel login screen aaye toh public production domain aur deployment protection settings check karo. Database error aaye toh production variable aur redeploy step check karo.
