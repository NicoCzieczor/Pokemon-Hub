"""Übersetzt SeededCli.java (Java 8, für CheerpJ) und packt es als ../PokeHubSeed.jar.

    python Randomizer/tools/build-seed-jar.py

Braucht javac (JDK ab 9 wegen --release 8). Ein `jar`-Programm ist nicht nötig – gepackt wird mit zipfile, mit
festem Datum, damit das Jar bei gleichem Quelltext Byte für Byte gleich bleibt.
"""
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
RANDO = os.path.dirname(HERE)
OUT = os.path.join(RANDO, 'PokeHubSeed.jar')
STAMP = (2026, 1, 1, 0, 0, 0)


def main():
    tmp = tempfile.mkdtemp(prefix='pokehub-seed-')
    try:
        subprocess.run(['javac', '--release', '8', '-encoding', 'UTF-8', '-nowarn',
                        '-cp', os.path.join(RANDO, 'PokeRandoZX.jar'), '-d', tmp,
                        os.path.join(HERE, 'SeededCli.java')], check=True)
        files = []
        for root, _, names in os.walk(tmp):
            for n in names:
                p = os.path.join(root, n)
                files.append((os.path.relpath(p, tmp).replace(os.sep, '/'), p))
        with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
            z.writestr(zipfile.ZipInfo('META-INF/MANIFEST.MF', STAMP), 'Manifest-Version: 1.0\r\nCreated-By: PokeHub\r\n\r\n')
            for name, p in sorted(files):
                info = zipfile.ZipInfo(name, STAMP)
                info.compress_type = zipfile.ZIP_DEFLATED
                with open(p, 'rb') as f:
                    z.writestr(info, f.read())
        print('geschrieben:', OUT, os.path.getsize(OUT), 'Byte')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    sys.exit(main())
