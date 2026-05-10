const sites = ['waterwoods', 'ferrariapark', 'riverbay'];
async function test() {
    for (const site of sites) {
        try {
            const r = await fetch(`https://${site}.api.biomex.app/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_name: 'rmt.interlock@gmail.com', password: 'interlock' })
            });
            const data = await r.json();
            console.log(site, data);
        } catch (e) {
            console.log(site, e.message);
        }
    }
}
test();
