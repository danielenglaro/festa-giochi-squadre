# Foto e audio della caccia al tesoro

Questi file **non** stanno in `public/`: li serve l'app solo alla squadra che ha sbloccato lo step.
Le estensioni accettate sono .mp3 .m4a .aac .wav .ogg per gli audio e .jpg .jpeg .png .webp per le foto.

## Audio (vocali)

| Squadra | Al contrario (lo sentono le squadre) | Originale (si sblocca con l'aiuto) |
|---|---|---|
| Rossi | `audio/rossi_contrario.mp3` | `audio/rossi_originale.mp3` |
| Blu | `audio/blu_contrario.mp3` | `audio/blu_originale.mp3` |
| Verdi | `audio/verdi_contrario.mp3` | `audio/verdi_originale.mp3` |
| Gialli | `audio/gialli_contrario.mp3` | `audio/gialli_originale.mp3` |

Se hai solo gli originali, `scripts/reverse-audio.sh` crea i file al contrario (serve ffmpeg).

## Foto zoom

| Squadra | File | Cosa si vede |
|---|---|---|
| Rossi | `foto/rossi_forno.jpg` | feritoie di aerazione del forno |
| Blu | `foto/blu_cucu.jpg` | statuina col cappello del cucù |
| Verdi | `foto/verdi_pendolo.jpg` | scritta «Walt» del pendolo |
| Gialli | `foto/gialli_tegola.jpg` | fiori e muschio della tegola decorata |

In alternativa si scattano dal telefono nella pagina *Prepara la caccia* (che ha la precedenza sui file).
