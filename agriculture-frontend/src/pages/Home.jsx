import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiRequest, getProductImageUrl } from '../api.js';
import { useSiteHeroImage } from '../hooks/useSiteHeroImage.js';
import hero from '../assets/HomeHero.png';
import vegetable from '../assets/vegetable.jpg';
import Fruit from '../assets/fruits.jpg';
import Grain from '../assets/Grains.jpg';
import seed from '../assets/seeds.jpg';
import Fertilizer from '../assets/Fertilizers.jpg';
import Medicinal from '../assets/MedicinalPlants.jpg';
import tools from '../assets/tools.jpg';
import flowers from '../assets/flowers.jpg';

import Farmer from '../assets/Farmerhero.jpg';

function Home() {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const { image: heroImage } = useSiteHeroImage("home", hero);
  const { image: farmerHeroImage } = useSiteHeroImage("farmers", Farmer);

  useEffect(() => {
    apiRequest('/api/products')
      .then(({ products }) => setFeaturedProducts(products.slice(0, 8)))
      .catch((error) => setProductsError(error.message || 'Unable to load products.'))
      .finally(() => setProductsLoading(false));
  }, []);

  return (
<div className="">   
<section
  className="relative min-h-150 w-full flex items-center justify-center bg-cover bg-center"
  style={{ backgroundImage: `url(${heroImage})` }}
>
  {/* Dark overlay */}
  <div className="absolute inset-0 bg-black/50"></div>

  {/* Hero content */}
  <div className="relative z-10 max-w-3xl px-6 text-center text-white">

    <h1 className="mb-6 text-4xl font-bold md:text-6xl">
      Fresh from Our Farms, Healthy for Your Family
    </h1>

    <p className="mb-8 text-lg leading-relaxed md:text-xl">
      Get fresh fruits, vegetables, and quality agricultural products
      directly from farmers near you. Shop according to your needs,
      support local farmers, and enjoy healthier living with fresh,
      farm-grown produce.
    </p>

    <div className="flex flex-wrap justify-center gap-4">
      <Link to="/products" className="rounded-lg bg-green-600 px-7 py-3 font-semibold text-white transition hover:bg-green-700">
        Shop Fresh Produce
      </Link>

      <Link to="/register" className="rounded-lg border-2 border-white px-7 py-3 font-semibold text-white transition hover:bg-white hover:text-green-800">
        Sell Your Products
      </Link>
    </div>

  </div>
</section>

{/* Explore our product */}
      <section className="mt-0">
        <h2 className=" mt-8 mb-4  h-10 text-2xl text-center font-bold bg-white" >Explore Our Products
        </h2>

       <div className ="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

    <div className="overflow-hidden rounded-lg bg-white p-4 shadow-md">
    <img
      src={vegetable}
      alt="Fresh vegetable"
      className="h-48 w-full rounded-lg object-cover"
    />

    <h4 className="mt-3 text-center text-xl font-bold text-green-800">
      Vegetables
    </h4>
  </div>
  

  <div className="overflow-hidden rounded-lg bg-white p-4 shadow-md">
    <img
      src={Fruit}
      alt="Fresh fruit"
      className="h-48 w-full rounded-lg object-cover"
    />

    <h4 className="mt-3 text-center text-xl font-bold text-green-800">
      Fruits
    </h4>
  </div>
 
  <div className="overflow-hidden rounded-lg bg-white p-4 shadow-md">
    <img
      src={Grain}
      alt="Fresh Grain"
      className="h-48 w-full rounded-lg object-cover"
    />

    <h4 className="mt-3 text-center text-xl font-bold text-green-800">
      Grain
    </h4>
  </div>

    <div className="overflow-hidden rounded-lg bg-white p-4 shadow-md">
    <img
      src={seed}
      alt="Fresh Herb"
      className="h-48 w-full rounded-lg object-cover"
    />

    <h4 className="mt-3 text-center text-xl font-bold text-green-800">
      Seeds
    </h4>
  </div>

   

     <div className="overflow-hidden rounded-lg bg-white p-4 shadow-md">
    <img
      src={Fertilizer}
      alt="Fertilizer"
      className="h-48 w-full rounded-lg object-cover"
    />

    <h4 className="mt-3 text-center text-xl font-bold text-green-800">
      Fertilizers
    </h4>
  </div>

<div className="overflow-hidden rounded-lg bg-white p-4 shadow-md">
    <img
      src={Medicinal}
      alt="Fresh medicine"
      className="h-48 w-full rounded-lg object-cover"
    />

    <h4 className="mt-3 text-center text-xl font-bold text-green-800">
      Medicinal Plants
    </h4>
  </div>


<div className="overflow-hidden rounded-lg bg-white p-4 shadow-md">
    <img
      src={tools}
      alt="tools"
      className="h-48 w-full rounded-lg object-cover"
    />

    <h4 className="mt-3 text-center text-xl font-bold text-green-800">
      Tools
    </h4>
  </div>

<div className="overflow-hidden rounded-lg bg-white p-4 shadow-md">
    <img
      src={flowers}
      alt="flowers"
      className="h-48 w-full rounded-lg object-cover"
    />

    <h4 className="mt-3 text-center text-xl font-bold text-green-800">
      Flowers
    </h4>
  </div>



  </div>
</section>
  



{/* Featured Products */}
      <section className="mt-0 px-4">
        <h2 className="mt-8 mb-4 text-2xl text-center font-bold bg-white">
          Featured Products
        </h2>

        {productsLoading && <p className="py-8 text-center text-gray-500">Loading published products...</p>}
        {productsError && <p role="alert" className="py-8 text-center text-red-700">{productsError}</p>}
        {!productsLoading && !productsError && featuredProducts.length === 0 && (
          <p className="py-8 text-center text-gray-500">No published products are available yet.</p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featuredProducts.map((product) => (
            <Link
              key={product.id}
              to={`/product/${product.id}`}
              className="overflow-hidden rounded-lg bg-white p-4 shadow-md transition hover:shadow-lg"
            >
              {product.image ? (
                <img
                  src={getProductImageUrl(product.image)}
                  alt={product.name}
                  className="h-48 w-full rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-48 items-center justify-center rounded-lg bg-green-50 text-5xl" aria-hidden="true">🌱</div>
              )}
              <h3 className="mt-3 text-center text-xl font-bold text-green-800">{product.name}</h3>
              <p className="mt-1 text-center text-gray-600">
                Rs. {Number(product.price).toLocaleString()} / {product.unit}
              </p>
            </Link>
          ))}
        </div>
        <div className="mt-5 text-center">
          <Link to="/products" className="font-semibold text-green-800 underline">
            Browse all products
          </Link>
        </div>
      </section>
 
{/* Farmer image with paddy */}

<section className=" mt-4 mb-4 relative flex h-64 w-full items-center justify-end overflow-hidden">
  {/* Background image inside text */}
 <img
  src={farmerHeroImage}
  alt="Local Farmer"
  className="absolute inset-0 h-full w-full object-cover object-center "
/>

  {/* Dark overlay */}
  <div className="absolute inset-0 bg-black/30"></div>

  {/* Content */}
  <div className="relative z-10 max-w-3xl px-6  text-white">

    <h1 className="mb-4 text-2xl font-bold md:text-4xl">
      Supporting Local Farmers
    </h1>

    <p className="text-sm leading-relaxed md:text-base">
     “Every farmer is a seed of hope, nurturing the earth to feed generations. By choosing locally grown products, we honor their hard work and dedication. Together, we can empower farming communities, create opportunities, and build a stronger future. Let’s grow together toward a greener, healthier, and more sustainable tomorrow.”
     </p>

  </div>

</section>


{/* Why choose us */}


        <section className="mt-4 mb-4 px-4 py-4">
           <h2 className=" mt-8 mb-4 text-2xl font-bold text-center "> Why Choose us ? </h2>
          <div className=" mt-6 mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

            <div className="overflow-hidden rounded-lg bg-green-200 p-4 shadow-md">
              <h2 className = "text-2xl font bold ">🌱 Fresh & Quality Products</h2>
              <p>Carefully selected agricultural products.</p>

            </div>

            <div className="overflow-hidden rounded-lg bg-green-200 p-4 shadow-md">
             <h2 className = "text-2xl font bold "> 🤝 Supporting Local Farmers </h2>
             <p>Helping farmers grow and reach more customers.</p>
            </div>

              <div className="overflow-hidden rounded-lg bg-green-200 p-4 shadow-md">
             <h2 className = "text-2xl font bold "> 🚚 Convenient Shopping </h2>
             <p>Agricultural products in one easy-to-access marketplace</p>
            </div>
             <div className="overflow-hidden rounded-lg bg-green-200 p-4 shadow-md">
             <h2 className = "text-2xl font bold "> 🛡️ Trusted Marketplace </h2>
             <p> Connecting buyers with reliable sellers.</p>
            </div>

          </div>

        </section>


       
    
  </div>
  
  );
}

export default Home;