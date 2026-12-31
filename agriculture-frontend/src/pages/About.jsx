import hero from "../assets/AboutHero.jpg";
import story from "../assets/AboutStory.jpg";
import mission from "../assets/mission.jpg";
import vission from "../assets/vissionImage.jpg";
import { useSiteHeroImage } from "../hooks/useSiteHeroImage.js";

function About() {
  const { image: heroImage } = useSiteHeroImage("about", hero);
  return (
    <div>
      <section
        className="relative mb-2 h-100 w-full flex items-center justify-center bg-cover bg-center"
        style={{ backgroundImage: `url(${heroImage})` }}
      >
        <div aria-hidden="true" className="absolute inset-0 bg-black/70"></div>

        {/* Hero content */}
        <div className="relative z-10 max-w-3xl px-6 text-center text-white">
          <h1 className="mb-6 text-4xl font-bold md:text-6xl">About Us</h1>
          <h3 className="mb-6 text-4xl font-bold md:text-2xl">
            Growing Together, Naturally.
          </h3>

          <p className="mb-8 text-lg leading-relaxed md:text-xl">
            Connecting farmers and customers through fresh agricultural
            products, quality service, and sustainable farming. Together, we
            support local farmers and build a healthier future. Fresh Farms.
            Happy Homes. Better Future.
          </p>

          {/* <div className="flex flex-wrap justify-center gap-4">
          <button className="rounded-lg bg-green-600 px-7 py-3 font-semibold text-white transition hover:bg-green-700">
            Shop Fresh Produce
          </button>
    
          <button className="rounded-lg border-2 border-white px-7 py-3 font-semibold text-white transition hover:bg-white hover:text-green-800">
            Sell Your Products
          </button>
        </div>
     */}
        </div>
      </section>
        {/* OUR STORY */}
      <section className="py-10 px-6">
  {/* Main container */}
  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">

    {/* Left side image */}
    <div className="w-full h-120 overflow-hidden rounded-lg">
      <img
        src={story}
        alt="Our AgriStore Story"
        className="w-full h-full object-cover rounded-lg"
      />
    </div>

    {/* Right side text */}
    <div className="text-lg text-left leading-relaxed">
      <h2 className=" mt-6 mb-2 text-2xl font-bold ">Our Story </h2>
      <p>
       Online Agriculture store  was created with a simple idea: to make fresh, green and
        locally grown agricultural products easily accessible to consumers
        while creating a direct connection between farmers and buyers. We
        recognized that agricultural products often pass through multiple
        intermediaries before reaching consumers, which can create
        challenges for both farmers and customers. Our platform aims to
        bridge this gap by providing an online marketplace where farmers
        and agricultural sellers can showcase their products and consumers
        can conveniently discover and purchase them directly. Through
        technology, we hope to make agricultural shopping easier,
        encourage local produce, and create opportunities for farmers to
        reach more customers.
      </p>
    </div>

  </div>
</section>


  {/* OUR mission  */}
      <section className="py-10 px-6">
  {/* Main container */}
  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">

    {/* left side text */}
    <div className="text-lg text-left leading-relaxed">
      <h2 className=" mt-6 mb-2 text-2xl font-bold ">Our Mission </h2>
      <p>
       Our mission is to bring farmers and consumers closer together through a simple, reliable, and convenient online agricultural platform. We aim to empower local farmers by providing them with better opportunities to showcase and sell their fresh, locally grown products while helping customers access healthy, high-quality agricultural goods directly from their source.
      By reducing unnecessary intermediaries, promoting fair opportunities, and encouraging sustainable farming practices, we strive to create a stronger connection between rural farming communities and modern consumers. We believe every farmer deserves recognition for their hard work and every customer deserves fresh, natural, and affordable products.
      </p>
    </div>
  {/* right side */}
   <div className="w-full h-full overflow-hidden rounded-lg">
      <img
        src={mission}
        alt="Our AgriStore Story"
        className="w-full h-full object-cover rounded-lg"
      />
    </div>
  </div>
</section>
{/* our vission */}
<section className="py-10 px-6">
  {/* Main container */}
  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">

    {/* Left side image */}
    <div className="w-full h-full overflow-hidden rounded-lg">
      <img
        src={vission}
        alt="Our AgriStore Story"
        className="w-full h-100 object-cover rounded-lg"
      />
    </div>

    {/* Right side text */}
    <div className="text-lg text-left leading-relaxed">
      <h2 className=" mt-6 mb-2 text-2xl font-bold ">Our Vission </h2>
      <p>
       To build a connected and sustainable agricultural marketplace where farmers are empowered,
        consumers have easy access to fresh and quality agricultural products, and technology brings 
        communities closer to agriculture.
      </p>
    </div>

  </div>
</section>

{/* Our core value */}

<section className="py-10 px-6 bg-green-50">

  {/* Heading */}
  <h2 className="text-3xl font-bold text-center text-green-800 mb-8">
    Our Core Values
  </h2>

  {/* Four boxes */}
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

    {/* Box 1 */}
    <div className="bg-white border border-green-100 rounded-xl shadow-sm p-6 text-center hover:shadow-md transition">
      <div className="text-4xl mb-3">🌿</div>
      <h3 className="font-bold text-green-900 mb-2">
        Freshness & Quality
      </h3>
      <p className="text-sm text-gray-600">
        Promoting fresh, green and quality agricultural products.
      </p>
    </div>

    {/* Box 2 */}
    <div className="bg-white border border-green-100 rounded-xl shadow-sm p-6 text-center hover:shadow-md transition">
      <div className="text-4xl mb-3">🤝</div>
      <h3 className="font-bold text-green-900 mb-2">
        Direct Connection
      </h3>
      <p className="text-sm text-gray-600">
        Bringing farmers, sellers and consumers closer by reducing intermediaries.
      </p>
    </div>

    {/* Box 3 */}
    <div className="bg-white border border-green-100 rounded-xl shadow-sm p-6 text-center hover:shadow-md transition">
      <div className="text-4xl mb-3">🛡️</div>
      <h3 className="font-bold text-green-900 mb-2">
        Trust & Transparency
      </h3>
      <p className="text-sm text-gray-600">
        Encouraging honest transactions and transparent product information.
      </p>
    </div>

    {/* Box 4 */}
    <div className="bg-white border border-green-100 rounded-xl shadow-sm p-6 text-center hover:shadow-md transition">
      <div className="text-4xl mb-3">🌱</div>
      <h3 className="font-bold text-green-900 mb-2">
        Sustainability
      </h3>
      <p className="text-sm text-gray-600">
        Supporting local agriculture and a greener future.
      </p>
    </div>

  </div>
</section>

    </div>
  );
}

export default About;
