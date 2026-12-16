"use strict";
// Modo de pago:
// - Con STRIPE_SECRET_KEY definida en .env -> cobro real (de prueba) con Stripe.
// - Sin ella -> MODO DEMOSTRACION: no se contacta a Stripe ni se cobra nada,
//   el pedido se crea igual con un idPayment "demo_...".
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const DEMO_MODE = !STRIPE_SECRET_KEY;
const stripe = DEMO_MODE ? null : require("stripe")(STRIPE_SECRET_KEY);

function calcDiscountPrice(price, discount) {
  if (!discount) return price;

  const discountAmount = (price * discount) / 100;
  const result = price - discountAmount;

  return result.toFixed(2);
}

/**
 * order controller
 */

const { createCoreController } = require("@strapi/strapi").factories;

module.exports = createCoreController("api::order.order", ({ strapi }) => ({
  async paymentOrder(ctx) {
    const { token, products, userId, addressShipping } = ctx.request.body;

    let totalPayment = 0;
    products.forEach((product) => {
      const priceTemp = calcDiscountPrice(product.price, product.discount);
      totalPayment += Number(priceTemp) * product.quantity;
    });

    let idPayment;
    if (DEMO_MODE) {
      idPayment = `demo_${Date.now()}`;
    } else {
      const charge = await stripe.charges.create({
        amount: Math.round(totalPayment * 100),
        currency: "eur",
        source: token,
        description: `User ID: ${userId}`,
      });
      idPayment = charge.id;
    }

    const data = {
      products,
      user: userId,
      totalPayment,
      idPayment,
      addressShipping,
    };

    const model = strapi.contentTypes["api::order.order"];
    const validData = await strapi.entityValidator.validateEntityCreation(
      model,
      data
    );

    const entry = await strapi.db
      .query("api::order.order")
      .create({ data: validData });

    return entry;
  },
}));
