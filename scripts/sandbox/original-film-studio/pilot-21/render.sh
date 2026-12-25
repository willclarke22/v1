set -euo pipefail
out=$(mktemp -d)
echo "$out"
export OMP_NUM_THREADS=4
for src in */*.cpp; do
 slug=${src%/*}
 frames=864
 if [[ $slug == hd-2d ]];then frames=576;fi
 g++ -O3 -std=c++17 -fopenmp -ffast-math "$src" -o "$out/run" -l:libcairo.so.2
 "$out/run" 1920 0 "$frames" "$((frames/24))" | ffmpeg -v error -f rawvideo -pix_fmt rgb24 -s 1920x1080 -r 24 -i - -i "$1/$slug.wav" -c:v libx264 -pix_fmt yuv420p -crf 18 -preset veryfast -c:a aac -b:a 224k -movflags +faststart "$out/$slug.mp4"
done
