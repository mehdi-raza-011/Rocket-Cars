# Rocket Cars

**🚀 Live site: [mehdi-raza-011.github.io/Rocket-Cars](https://mehdi-raza-011.github.io/Rocket-Cars/)**

A fictional battle-car dealership: a storefront with a 3D garage where you can customise eight original cars, and an admin dashboard that runs on the same data. Plain HTML, CSS and JavaScript plus [three.js](https://threejs.org) for the 3D, with no framework, build step or backend server.

![Rocket Cars](assets/social.png)

## What it does

**Storefront**
- Eight original 3D cars, built from code: Brickett, Pounce, Haulmark, Rallo, Drover, Longjaw, Slipknife and Skimmer
- 3D garage with 14 paints, nine two-colour skins, five finishes, five wheel sets, three spoilers, four toppers, underglow and five boost trails
- Price that updates as you build, plus saved builds and links to share them
- Inventory with search, filters and sorting, kept in the URL so results can be shared
- Compare up to three cars, save favourites and estimate monthly payments
- Quote, trade-in and contact forms with inline validation; a quote carries your build with it
- Profiles where customers follow their requests, with no passwords

**Admin dashboard**
- Revenue, sales and stock overview with charts drawn in SVG
- Add, edit, delete and undo for cars and customers
- Record sales (stock updates automatically) and export them as CSV
- Requests sent from the storefront arrive here, with the customer's build on each quote and a status they can see

Works on phones, by keyboard and in dark or light theme, and respects reduced-motion settings.

## Try it

Open the [live site](https://mehdi-raza-011.github.io/Rocket-Cars/login.html) and choose **Demo customer** or **Demo admin**.

To run it locally, use a local server. Opening the files directly won't work, because the 3D code uses JavaScript modules.

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Structure

```text
*.html            one file per page
css/style.css     design tokens and components
js/store.js       data layer (localStorage) and profiles
js/catalog.js     paints, skins, parts and prices
js/cars3d.js      the eight car models, built from code
js/stage3d.js     3D stage: camera, lights, underglow, boost trails
js/garage.js      the garage page
js/ui.js          shared interface: cards, forms, toasts, theme
js/<page>.js      scripts for the other pages
vendor/           three.min.js and its licence
assets/cars       car pictures
assets/parts      pictures of skins, finishes and parts
assets/           font, icon, social image
```

## Good to know

This is a front-end demo. All data stays in the visitor's own browser, so requests don't travel between devices, and profiles are not a security feature: anyone can open the demo admin. A real deployment would replace `js/store.js` with a server.

The original version is on the [`v1-original`](https://github.com/mehdi-raza-011/Rocket-Cars/tree/v1-original) branch.

Student project. All cars are original designs. three.js is bundled in `vendor/` under the MIT License. The [Saira](https://github.com/Omnibus-Type/Saira) typeface is used under the SIL Open Font License.
