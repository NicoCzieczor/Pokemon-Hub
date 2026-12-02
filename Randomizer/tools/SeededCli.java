/*
 * SeededCli – wie der Kommandozeilen-Modus des Universal Pokémon Randomizer ZX 4.6.1 (CliRandomizer), aber mit
 * vorgegebenem Seed. Damit lässt sich ein gewürfeltes Spiel genau so noch einmal erzeugen – oder später nur sein
 * Spoiler-Log. Der Ablauf ist aus CliRandomizer.performDirectRandomization übernommen (Einstellungen lesen,
 * eigene Namen, ROM laden, tweakForRom, Randomizer.randomize mit Seed, Log mit BOM).
 *
 *   -s einstellungen.rnqs -i rom -o ausgabe [-d] [-l] [-seed <Zahl>]
 *
 * Ohne -seed wird wie im Original ein zufälliger Seed gewählt. Der Seed steht so oder so im Log („Random Seed: …“)
 * und wird zusätzlich als „SEED <Zahl>“ ausgegeben.
 *
 * Lizenz: GPL-3.0 wie der Randomizer selbst (siehe ../LIZENZ.txt). Übersetzen (Java 8 für CheerpJ):
 *   python Randomizer/tools/build-seed-jar.py   (javac --release 8, gepackt als ../PokeHubSeed.jar)
 */
package com.pokehub;

import com.dabomstew.pkrandom.FileFunctions;
import com.dabomstew.pkrandom.RandomSource;
import com.dabomstew.pkrandom.Randomizer;
import com.dabomstew.pkrandom.Settings;
import com.dabomstew.pkrandom.romhandlers.*;

import java.io.*;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.ResourceBundle;

public class SeededCli {

    private static final ResourceBundle bundle = ResourceBundle.getBundle("com/dabomstew/pkrandom/newgui/Bundle");

    public static void main(String[] args) {
        String settingsPath = null, romPath = null, outPath = null;
        boolean saveAsDirectory = false, saveLog = false;
        Long seed = null;
        for (int i = 0; i < args.length; i++) {
            switch (args[i]) {
                case "-s": settingsPath = args[++i]; break;
                case "-i": romPath = args[++i]; break;
                case "-o": outPath = args[++i]; break;
                case "-d": saveAsDirectory = true; break;
                case "-l": saveLog = true; break;
                case "-seed": seed = Long.parseLong(args[++i]); break;
                default: System.err.println("Unbekannt: " + args[i]); System.exit(2);
            }
        }
        if (settingsPath == null || romPath == null || outPath == null) {
            System.err.println("Aufruf: -s settings.rnqs -i rom -o out [-d] [-l] [-seed N]");
            System.exit(2);
        }
        System.exit(run(settingsPath, romPath, outPath, saveAsDirectory, saveLog, seed) ? 0 : 1);
    }

    static boolean run(String settingsPath, String romPath, String outPath, boolean saveAsDirectory, boolean saveLog, Long seed) {
        RomHandler.Factory[] checkHandlers = new RomHandler.Factory[] {
                new Gen1RomHandler.Factory(), new Gen2RomHandler.Factory(), new Gen3RomHandler.Factory(),
                new Gen4RomHandler.Factory(), new Gen5RomHandler.Factory(), new Gen6RomHandler.Factory(),
                new Gen7RomHandler.Factory()
        };
        Settings settings;
        try (FileInputStream fis = new FileInputStream(new File(settingsPath))) {
            settings = Settings.read(fis);
            settings.setCustomNames(FileFunctions.getCustomNames());
        } catch (UnsupportedOperationException | IllegalArgumentException | IOException ex) {
            ex.printStackTrace();
            return false;
        }
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        PrintStream log;
        try {
            log = new PrintStream(baos, false, "UTF-8");
        } catch (UnsupportedEncodingException e) {
            log = new PrintStream(baos);
        }
        try {
            File romFile = new File(romPath);
            for (RomHandler.Factory rhf : checkHandlers) {
                if (!rhf.isLoadable(romFile.getAbsolutePath())) continue;
                RomHandler romHandler = rhf.create(RandomSource.instance());
                romHandler.loadRom(romFile.getAbsolutePath());
                if (saveAsDirectory && romHandler.generationOfPokemon() != 6 && romHandler.generationOfPokemon() != 7) {
                    saveAsDirectory = false;
                }
                settings.tweakForRom(romHandler);          // wie CliRandomizer.displaySettingsWarnings

                File fh = new File(outPath);
                if (!saveAsDirectory) {
                    List<String> extensions = new ArrayList<>(Arrays.asList("sgb", "gbc", "gba", "nds", "cxi"));
                    extensions.remove(romHandler.getDefaultExtension());
                    fh = FileFunctions.fixFilename(fh, romHandler.getDefaultExtension(), extensions);
                }
                String filename = fh.getAbsolutePath();
                long useSeed = seed != null ? seed : RandomSource.pickSeed();
                Randomizer randomizer = new Randomizer(settings, romHandler, bundle, saveAsDirectory);
                randomizer.randomize(filename, log, useSeed);
                log.close();
                if (saveLog) {
                    try (FileOutputStream fos = new FileOutputStream(filename + ".log")) {
                        fos.write(0xEF);
                        fos.write(0xBB);
                        fos.write(0xBF);
                        fos.write(baos.toByteArray());
                    } catch (IOException e) {
                        System.err.println("Could not write log.");
                    }
                }
                System.out.println("SEED " + useSeed);
                System.out.println("Randomized successfully!");
                return true;
            }
            System.err.println("Unsupported ROM: " + romFile.getName());
        } catch (Exception e) {
            e.printStackTrace();
        }
        return false;
    }
}
