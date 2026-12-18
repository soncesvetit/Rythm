"""Write Finder layout on the mounted volume without scripting Finder."""
import sys
from pathlib import Path

from ds_store import DSStore
from mac_alias import Alias

root = Path(sys.argv[1])
background = root / ".background" / "Cover.tiff"
alias = Alias.for_file(str(background))
alias.volume.posix_path = "/Volumes/Ритм".encode()
with DSStore.open(str(root / ".DS_Store"), "w+") as store:
    store["."]["bwsp"] = {
        "ShowStatusBar": False, "ShowPathbar": False, "ShowSidebar": False,
        "ShowToolbar": False, "ShowTabView": False, "ContainerShowSidebar": False,
        "WindowBounds": "{{160, 140}, {680, 440}}",
    }
    store["."]["vSrn"] = (b"long", 1)
    store["."]["icvl"] = (b"type", b"icnv")
    store["."]["icvp"] = {
        "viewOptionsVersion": 1, "backgroundType": 2,
        "backgroundImageAlias": alias.to_bytes(),
        "gridOffsetX": 0.0, "gridOffsetY": 0.0, "gridSpacing": 100.0,
        "arrangeBy": "none", "iconSize": 108.0, "textSize": 13.0,
        "labelOnBottom": True, "showIconPreview": True, "showItemInfo": False,
        "scrollPositionX": 0.0, "scrollPositionY": 0.0,
    }
    store["Ritm.app"]["Iloc"] = (175, 240)
    store["Applications"]["Iloc"] = (505, 240)
