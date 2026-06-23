document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);

    const name = params.get('name') ? params.get('name').toLowerCase() : '';
    const price = params.get('price') ? parseFloat(params.get('price')) : Infinity;
    const year = params.get('year') ? parseInt(params.get('year')) : 0;
    const mileage = params.get('mileage') ? parseInt(params.get('mileage')) : Infinity;
    const condition = params.get('condition') ? params.get('condition').toLowerCase() : '';

       const cars = [
  {
    name: 'Octane',
    price: 20000,
    year: 2025,
    type: 'Battle-Car',
    hitbox: 'Octane',
    paintFinish: 'Titanium White',
    boost: 'Standard Boost Equipped',
    certified: 'Striker',
    condition: 'Brand New',
    image: 'octane.jpeg',
    link: 'carmodel1Logdot.html'
  },
  {
    name: 'Dominus',
    price: 25000,
    year: 2023,
    type: 'Battle-Car',
    hitbox: 'Dominus',
    paintFinish: 'Crimson',
    boost: 'Crimson Flamethrower',
    certified: 'Playmaker',
    condition: 'Excellent',
    image: 'dominus.jpeg',
    link: 'carmodel2Logdot.html'
  },
  {
    name: 'Fennec',
    price: 70000,
    year: 2023,
    type: 'Battle-Car',
    hitbox: 'Fennec',
    paintFinish: 'Sky Blue',
    boost: 'Sky Blue Lightning',
    certified: 'Turtle',
    condition: 'Pre-Owned',
    image: 'fennec.jpeg',
    link: 'carmodel3Logdot.html'
  },
  {
    name: 'Merc',
    price: 90000,
    year: 2020,
    type: 'Battle-Car',
    hitbox: 'Merc',
    paintFinish: 'Burnt Sienna',
    boost: 'Burnt Sienna Ion',
    certified: 'Guardian',
    condition: 'Pre-Owned',
    image: 'merc.jpeg',
    link: 'carmodel4Logdot.html'
  }

    ];


    const filteredCars = cars.filter(car => {
        return (name === '' || car.name.toLowerCase().includes(name)) &&
               (price === Infinity || car.price <= price) &&
               (year === 0 || car.year === year) &&
               (mileage === Infinity || car.mileage <= mileage) &&
               (condition === '' || car.condition.toLowerCase().includes(condition));
    });

    const carList = document.getElementById('carList');
    carList.innerHTML = '';

    if (filteredCars.length === 0) {
        carList.innerHTML = '<p>No cars found matching your criteria.</p>';
    } else {
        filteredCars.forEach(car => {
            const carDiv = document.createElement('div');
            carDiv.classList.add('car');
            carDiv.innerHTML = `
                <a href="${car.link}">
                    <img src="${car.image}" alt="${car.name}">
                </a>
                <a href="${car.link}">
                    <h2>${car.name}</h2>
                </a>
                <p>Price: $${car.price}</p>
                <p>Year: ${car.year}</p>
                <p>Mileage: ${car.mileage} miles</p>
                <p>Condition: ${car.condition}</p>
            `;
            carList.appendChild(carDiv);
        });
    }
});

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
