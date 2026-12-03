#!/bin/bash
# Render the missing or changed shots with the cache (render_all.py), stopping cleanly after 580 s.
# Run in the foreground and repeat until it prints ALLDONE.
python3 "$(dirname "$(readlink -f "$0")")/render_all.py" 580
