"""Allow only the named public prototype, from the staging landing pages only."""
import sys
from pathlib import Path

location = Path(sys.argv[1])
source = location.read_text()
csp = "frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"
assert source.count(csp) == 1 and "$enp_pathy_frame_origin" not in source
print("""map $request_uri $enp_pathy_frame_origin {
    default "'none'";
    ~^/(?:presentacion/?)?(?:[?].*)?$ https://english-new-path-chatbot.vercel.app;
}""")
sys.stdout.write(source.replace(csp, "frame-src $enp_pathy_frame_origin; object-src 'none'; base-uri 'self'; form-action 'self'"))
