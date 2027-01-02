#!/bin/sh
# From the project root, export the ship and its wake inside the card's gold frame.
set -eu
for size in 180 192 512; do
  convert assets/cards/back.png -crop 866x866+54+231 +repage -resize "${size}x${size}" -strip "PNG24:public/magistrate-$size.png"
done
