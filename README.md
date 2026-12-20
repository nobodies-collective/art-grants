# Art Grants

The pages of [art.nobodies.team](https://art.nobodies.team): art proposals for Elsewhere, event by event. Artists log in with their
email, write their proposal and talk with the art team here; the art team decides here.

GitHub Pages shows these files as they are. Every page asks `elsewhere-art.jonasjohansson.se` for what the person looking may see.
Of the artworks that are on the site the name, the intro and the address of the first picture are here too, one file each, so a link
to one shows them in a chat. Nothing else about a proposal or a person is in this repository.

`.github/workflows/previews.yml` writes those files anew every night at 04:23 UTC, and takes away those of artworks that are gone.

Everything else is built from the site's own source (the repository `elsewhere-art`, `node scripts/pages.ts`), so changes are made
there and not here. Whoever can push here decides what the login page does.
