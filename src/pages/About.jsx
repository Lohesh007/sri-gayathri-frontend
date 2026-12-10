// src/pages/About.jsx
import React from "react";
import { Link } from "react-router-dom";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import { BrandCrestFull } from "../components/BrandCrest";
import {
  MapPinIcon,
  ShieldCheckIcon,
  PackageIcon,
  PhoneIcon,
  MailIcon,
  SparkleCrossIcon,
} from "../components/Icons";
import "../styles/AboutContact.css";

const About = () => {
  const brandPillars = [
    {
      Icon: MapPinIcon,
      title: "Roots in Velankanni",
      desc: "Operating from the pilgrimage town of Velankanni, Tamil Nadu, offering Catholic devotional articles.",
    },
    {
      Icon: ShieldCheckIcon,
      title: "Carefully Selected Items",
      desc: "Statues, rosaries, and crucifixes inspected for finish, durability, and faithful craftsmanship.",
    },
    {
      Icon: PackageIcon,
      title: "Protective Packaging",
      desc: "Orders are carefully cushioned and packed to help delicate statues and frames travel securely.",
    },
  ];

  const purchaseChannels = [
    {
      Icon: MailIcon,
      title: "WhatsApp Direct",
      desc: "Message us directly to check current stock, request bulk quotes, or ask product questions.",
      actionText: "Chat on WhatsApp",
      link: "https://wa.me/919842004217?text=Hi!%20I%20want%20to%20know%20more%20about%20your%20religious%20items.",
      external: true,
    },
    {
      Icon: PhoneIcon,
      title: "Direct Phone Support",
      desc: "Call our store phone line directly for assistance with orders, payment queries, or store directions.",
      actionText: "Call +91 95975 80853",
      link: "tel:+919597580853",
      external: false,
    },
    {
      Icon: SparkleCrossIcon,
      title: "Instagram Page",
      desc: "Follow our storefront updates to browse new devotional items and message us anytime.",
      actionText: "Follow on Instagram",
      link: "https://www.instagram.com/sri_gayathri_religious",
      external: true,
    },
  ];

  return (
    <div className="about-page-wrapper">
      {/* HERO SECTION */}
      <section className="about-hero">
        <div className="about-hero-overlay">
          <BrandCrestFull className="about-hero-crest" />
          <h1 className="about-hero-title">{STORE_FULL_NAME}</h1>
          <p className="about-hero-subtitle">
            Religious articles, statues, rosaries, and devotional gifts from Velankanni.
          </p>
        </div>
      </section>

      <div className="about-content-container">
        {/* MISSION STATEMENT */}
        <section className="about-card mission-section">
          <h2 className="about-section-title">Our Mission &amp; Story</h2>
          <p>
            For years, <strong>{STORE_FULL_NAME}</strong> has served pilgrims and families from our
            store in Velankanni, Tamil Nadu. By bringing our store heritage online, we make statues,
            rosaries, crucifixes, framed photos, and church supplies easy to browse and order across
            India.
          </p>
          <p>
            Whether you are choosing a statue for your family prayer corner, a rosary for daily
            devotion, or bulk items for church feasts and sacraments, we are committed to honest
            pricing and attentive service.
          </p>
        </section>

        {/* CORE VALUES / BRAND PILLARS */}
        <section className="about-pillars-section">
          <h2 className="about-section-title text-center">Why Choose {STORE_FULL_NAME}?</h2>
          <div className="about-pillars-grid">
            {brandPillars.map((pillar, i) => {
              const Icon = pillar.Icon;
              return (
                <div className="about-pillar-card" key={i}>
                  <div className="about-card-content">
                    <div className="pillar-icon" aria-hidden="true">
                      <Icon size={28} />
                    </div>
                    <h3>{pillar.title}</h3>
                    <p>{pillar.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* WHAT WE OFFER */}
        <section className="about-card offer-details-section">
          <h2 className="about-section-title">Devotional Collections</h2>
          <p>
            Explore our collection of Catholic devotional articles, including:
          </p>
          <div className="collections-bullet-grid">
            <div className="bullet-col">
              <p>
                <SparkleCrossIcon size={15} className="inline-gold-icon" />{" "}
                <strong>Rosaries:</strong> Thread, wood, 10 bead, and steel chain rosaries.
              </p>
              <p>
                <SparkleCrossIcon size={15} className="inline-gold-icon" />{" "}
                <strong>Candle Stands &amp; Crosses:</strong> Car stands, candle stands, and crucifixes.
              </p>
            </div>
            <div className="bullet-col">
              <p>
                <SparkleCrossIcon size={15} className="inline-gold-icon" />{" "}
                <strong>Statues:</strong> Fibre, ceramic, radium, and Plaster of Paris holy figures.
              </p>
              <p>
                <SparkleCrossIcon size={15} className="inline-gold-icon" />{" "}
                <strong>Framed Photos:</strong> Golden border and wooden framed portraits of saints.
              </p>
            </div>
          </div>
          <div className="about-explore-row">
            <Link to="/products" className="about-explore-btn">
              Explore Our Full Catalog
            </Link>
          </div>
        </section>

        {/* PURCHASE & CONTACT CHANNELS */}
        <section className="about-purchase-section">
          <h2 className="about-section-title text-center">Quick Support &amp; Ordering</h2>
          <p className="purchase-subtitle text-center">
            Need help choosing items or placing a bulk parish inquiry? Reach us directly through these
            channels:
          </p>

          <div className="purchase-channels-grid">
            {purchaseChannels.map((chan, i) => {
              const Icon = chan.Icon;
              return (
                <div className="purchase-channel-card" key={i}>
                  <div className="about-card-content">
                    <div className="channel-icon" aria-hidden="true">
                      <Icon size={28} />
                    </div>
                    <h3>{chan.title}</h3>
                    <p>{chan.desc}</p>
                    <a
                      href={chan.link}
                      className="channel-action-btn"
                      {...(chan.external
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                    >
                      {chan.actionText}
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};

export default About;
