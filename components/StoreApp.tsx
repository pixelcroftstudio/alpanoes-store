"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  CATS, GRADES, INSTAGRAM_URL, STATES, STATUSES, FREE_SHIPPING_OVER,
  inr, orderTotals, savings, waLink,
  type Category, type Order, type Payment, type Product,
} from "@/lib/catalog";
import { validateCustomer, type CustomerErrors } from "@/lib/validate";
import { ProductArt } from "./ProductArt";
import { AccountControl, GoogleMark, useAuthInfo } from "./auth";

type PublicOrder = Omit<Order, "userId">;
type CartLine = { id: string; qty: number };
type Sort = "featured" | "low" | "high" | "save";
type ModalState =
  | { kind: "product"; id: string }
  | { kind: "checkout" }
  | { kind: "success"; order: PublicOrder }
  | { kind: "track"; id?: string; phone?: string }
  | { kind: "orders" }
  | null;

const CART_KEY = "alpanoes_cart";
const CUSTOMER_KEY = "alpanoes_customer";
const HELLO = waLink("Hi Alpanoes! I saw your website and have a question.");

function stockInfo(p: Product) {
  if (p.stock <= 0) return { cls: "none", text: "Sold out" };
  if (p.stock <= 3) return { cls: "low", text: `Only ${p.stock} left` };
  return { cls: "", text: "In stock" };
}

export default function StoreApp() {
  const auth = useAuthInfo();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [ordering, setOrdering] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>(null);
  const [cat, setCat] = useState<"all" | Category>("all");
  const [q, setQ] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("featured");
  const [toastMsg, setToastMsg] = useState("");
  const [checkoutAfterSignIn, setCheckoutAfterSignIn] = useState(false);

  const toastTimer = useRef<number | undefined>(undefined);
  const toast = useCallback((m: string) => {
    setToastMsg(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(""), 2400);
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setProducts(data.products);
      setOrdering(data.ordering);
      setLoadError("");
    } catch {
      setLoadError("Couldn't load products. Please refresh the page.");
    }
  }, []);

  // First load: products, saved cart, and a shared product link (#p-<id>).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading saved cart from localStorage on mount
    try { setCart(JSON.parse(localStorage.getItem(CART_KEY) || "[]")); } catch { /* empty cart */ }
    loadProducts();
    if (location.hash.startsWith("#p-")) setModal({ kind: "product", id: location.hash.slice(3) });
  }, [loadProducts]);

  const byId = useMemo(() => new Map((products ?? []).map(p => [p.id, p])), [products]);

  // Keep the cart within what is in stock.
  const lines = useMemo(() => cart
    .map(c => ({ ...c, p: byId.get(c.id)! }))
    .filter(c => c.p && c.p.stock > 0)
    .map(c => ({ ...c, qty: Math.min(c.qty, c.p.stock) })), [cart, byId]);

  const saveCart = (next: CartLine[]) => {
    setCart(next);
    localStorage.setItem(CART_KEY, JSON.stringify(next));
  };

  const addToCart = (id: string) => {
    const p = byId.get(id);
    if (!p) return;
    const have = cart.find(c => c.id === id)?.qty ?? 0;
    if (have >= p.stock) { toast(`Only ${p.stock} in stock`); return; }
    saveCart(have ? cart.map(c => c.id === id ? { ...c, qty: c.qty + 1 } : c) : [...cart, { id, qty: 1 }]);
    toast("Added to cart");
  };
  const setQty = (id: string, qty: number) =>
    saveCart(cart.map(c => c.id === id ? { ...c, qty } : c).filter(c => c.qty > 0));

  const closeAll = () => {
    setModal(null);
    setCartOpen(false);
    if (location.hash.startsWith("#p-")) history.replaceState(null, "", location.pathname);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeAll(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openProduct = (id: string) => {
    history.replaceState(null, "", "#p-" + id);
    setModal({ kind: "product", id });
  };

  const startCheckout = () => {
    setCartOpen(false);
    if (!ordering) { toast("Ordering isn't switched on yet"); return; }
    if (auth.enabled && !auth.signedIn) {
      setCheckoutAfterSignIn(true);
      toast("Sign in with Google to place your order");
      auth.openSignIn();
      return;
    }
    setModal({ kind: "checkout" });
  };
  // Carry on to checkout once the customer has signed in.
  useEffect(() => {
    if (checkoutAfterSignIn && auth.signedIn) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reacting to Clerk's sign-in finishing
      setCheckoutAfterSignIn(false);
      setModal({ kind: "checkout" });
    }
  }, [checkoutAfterSignIn, auth.signedIn]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const inStockFirst = (a: Product, b: Product) => Number(b.stock > 0) - Number(a.stock > 0);
    const sorters: Record<Sort, (a: Product, b: Product) => number> = {
      featured: (a, b) => inStockFirst(a, b) || Number(!!b.featured) - Number(!!a.featured),
      low: (a, b) => inStockFirst(a, b) || a.price - b.price,
      high: (a, b) => inStockFirst(a, b) || b.price - a.price,
      save: (a, b) => inStockFirst(a, b) || savings(b) - savings(a),
    };
    return (products ?? []).filter(p =>
      (cat === "all" || p.cat === cat) &&
      (!inStockOnly || p.stock > 0) &&
      (!needle || `${p.name} ${CATS[p.cat]} ${p.specs.join(" ")}`.toLowerCase().includes(needle)),
    ).sort(sorters[sort]);
  }, [products, cat, q, inStockOnly, sort]);

  const counts = useMemo(() => {
    const c: Partial<Record<Category, number>> = {};
    (products ?? []).forEach(p => { c[p.cat] = (c[p.cat] ?? 0) + 1; });
    return c;
  }, [products]);

  const cartCount = lines.reduce((s, l) => s + l.qty, 0);
  const overlayOn = cartOpen || modal !== null;

  return (
    <>
      <div className="demo-bar">
        Demo store built for Alpanoes. Products and prices are samples.
        {!ordering && <> Ordering is switched off until the database is connected.</>}
      </div>

      <header className="topbar">
        <Link className="brand" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo" src="/logo.png" alt="" width={38} height={38} />
          <span>Alpanoes<small>Computer &amp; laptop parts</small></span>
        </Link>
        <div className="search">
          <input type="search" placeholder="Search RAM, SSD, graphics cards, laptops…" aria-label="Search products"
            value={q} onChange={e => {
              setQ(e.target.value);
              const shop = document.getElementById("shop");
              if (e.target.value && shop && window.scrollY < shop.offsetTop - 120) shop.scrollIntoView();
            }} />
        </div>
        <nav className="top-actions">
          <button className="btn ghost hide-sm" onClick={() => setModal({ kind: "track" })}>Track order</button>
          <AccountControl onMyOrders={() => setModal({ kind: "orders" })} />
          <button className="btn cart-btn" onClick={() => setCartOpen(true)}>Cart <span className="count">{cartCount}</span></button>
        </nav>
      </header>

      <section className="hero">
        <div>
          <h1>Tested second-hand PC &amp; laptop parts, at a fraction of the price.</h1>
          <p>RAM, SSDs, NVMe drives, hard disks, graphics cards and laptops. Every part is checked before it ships, and we deliver all over India.</p>
          <div className="hero-ctas">
            <a className="btn" href="#shop">Shop now</a>
            <a className="btn ghost" href={HELLO} target="_blank" rel="noopener">Ask on WhatsApp</a>
          </div>
        </div>
        <div className="trust">
          <div><b>Tested before dispatch</b><span>Health reports for drives, stress tests for GPUs</span></div>
          <div><b>7-day checking warranty</b><span>Not working? We replace or refund.</span></div>
          <div><b>Pan-India shipping</b><span>Free over {inr(FREE_SHIPPING_OVER)}, tracked by courier</span></div>
          <div><b>UPI or Cash on Delivery</b><span>Pay the way you prefer</span></div>
        </div>
      </section>

      <section className="section" id="shop">
        <div className="section-head"><h2>Shop by category</h2></div>
        <div className="chips">
          <button className={`chip ${cat === "all" ? "on" : ""}`} onClick={() => setCat("all")}>All<span>{products?.length ?? 0}</span></button>
          {(Object.keys(CATS) as Category[]).filter(k => counts[k]).map(k => (
            <button key={k} className={`chip ${cat === k ? "on" : ""}`} onClick={() => setCat(k)}>{CATS[k]}<span>{counts[k]}</span></button>
          ))}
        </div>
        <div className="toolbar">
          <label><input type="checkbox" checked={inStockOnly} onChange={e => setInStockOnly(e.target.checked)} /> In stock only</label>
          <select aria-label="Sort products" value={sort} onChange={e => setSort(e.target.value as Sort)}>
            <option value="featured">Featured</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
            <option value="save">Biggest savings</option>
          </select>
          <span className="result-count">{products ? `${list.length} item${list.length === 1 ? "" : "s"}` : ""}</span>
        </div>
        <div className="grid">
          {loadError && <div className="empty">{loadError}</div>}
          {!products && !loadError && Array.from({ length: 8 }, (_, i) => <div key={i} className="card skeleton" />)}
          {products && !list.length && <div className="empty">No parts match that search. Try another word, or ask on WhatsApp.</div>}
          {list.map(p => <ProductCard key={p.id} p={p} onOpen={() => openProduct(p.id)} onAdd={() => addToCart(p.id)} />)}
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2>How ordering works</h2></div>
        <div className="how">
          <Step n={1} title="Pick your parts">Browse live stock with condition grade and price. No more “is this available?” messages.</Step>
          <Step n={2} title="Sign in and order">Sign in with Google in one tap, add your address, and choose UPI or Cash on Delivery.</Step>
          <Step n={3} title="Confirm on WhatsApp">One tap sends the full order to Alpanoes, who confirms it and shares UPI details.</Step>
          <Step n={4} title="Track the delivery">See when it&apos;s packed and shipped, with the courier tracking number, under My orders.</Step>
        </div>
      </section>

      <footer>
        <div><b style={{ color: "var(--ink)" }}>Alpanoes</b> · All computer and laptop hardware in one place · Delivering all over India</div>
        <div>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener">Instagram</a>
          <a href={HELLO} target="_blank" rel="noopener">WhatsApp</a>
          <button className="link-btn" onClick={() => setModal({ kind: "track" })}>Track order</button>
        </div>
      </footer>

      <a className="wa-float" href={HELLO} target="_blank" rel="noopener" aria-label="Chat on WhatsApp"><WhatsAppIcon /></a>

      <div className={`overlay ${overlayOn ? "show" : ""}`} onClick={closeAll} />

      <aside className={`drawer ${cartOpen ? "show" : ""}`} aria-label="Cart" aria-hidden={!cartOpen}>
        <div className="drawer-head"><h2>Your cart</h2><button className="x" onClick={closeAll} aria-label="Close">×</button></div>
        <div className="drawer-body">
          {!lines.length && <div className="empty">Your cart is empty.</div>}
          {lines.map(l => (
            <div className="line" key={l.id}>
              <div className="thumb"><ProductArt cat={l.p.cat} /></div>
              <div><div className="nm">{l.p.name}</div><div className="pr">{inr(l.p.price)} · {GRADES[l.p.grade].label}</div></div>
              <div className="qty">
                <button onClick={() => setQty(l.id, l.qty - 1)} aria-label="Less">−</button>
                <span>{l.qty}</span>
                <button onClick={() => addToCart(l.id)} aria-label="More">+</button>
              </div>
            </div>
          ))}
        </div>
        <div className="drawer-foot">
          {lines.length ? <CartTotals lines={lines} onCheckout={startCheckout} signInFirst={auth.enabled && !auth.signedIn} />
            : <button className="btn outline full" onClick={closeAll}>Continue shopping</button>}
        </div>
      </aside>

      <div className={`modal ${modal ? "show" : ""}`} role="dialog" aria-modal="true"
        onClick={e => { if (e.target === e.currentTarget) closeAll(); }}>
        {modal?.kind === "product" && byId.get(modal.id) && (
          <ProductDetail p={byId.get(modal.id)!} onClose={closeAll} toast={toast}
            onAdd={() => { addToCart(modal.id); setModal(null); history.replaceState(null, "", location.pathname); setCartOpen(true); }} />
        )}
        {modal?.kind === "checkout" && (
          <Checkout lines={lines} onClose={closeAll} onPlaced={order => {
            saveCart([]);
            loadProducts();
            setModal({ kind: "success", order });
          }} />
        )}
        {modal?.kind === "success" && (
          <Success order={modal.order} onTrack={() => setModal({ kind: "track", id: modal.order.id, phone: modal.order.customer.phone })} />
        )}
        {modal?.kind === "track" && <Track onClose={closeAll} initialId={modal.id} initialPhone={modal.phone} />}
        {modal?.kind === "orders" && <MyOrders onClose={closeAll} />}
      </div>

      <div className={`toast ${toastMsg ? "show" : ""}`} role="status">{toastMsg}</div>
    </>
  );
}

// ---------- Pieces ----------
function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return <div className="step"><div className="n">{n}</div><h3>{title}</h3><p>{children}</p></div>;
}

function ProductCard({ p, onOpen, onAdd }: { p: Product; onOpen: () => void; onAdd: () => void }) {
  const s = stockInfo(p);
  const out = p.stock <= 0;
  return (
    <article className={`card ${out ? "out" : ""}`} onClick={onOpen}>
      <div className="art">
        <ProductArt cat={p.cat} />
        <span className={`grade g${p.grade}`}>{GRADES[p.grade].label}</span>
        {out && <span className="sold">Sold out</span>}
      </div>
      <div className="body">
        <div className="cat">{CATS[p.cat]}</div>
        <h3>{p.name}</h3>
        <p className="spec">{p.specs.slice(0, 2).join(" · ")}</p>
        <div className="price"><b>{inr(p.price)}</b><s>{inr(p.mrp)}</s><span className="off">{savings(p)}% off</span></div>
        <div className={`stock ${s.cls}`}>{s.text}</div>
        {out ? (
          <a className="btn outline full" target="_blank" rel="noopener" onClick={e => e.stopPropagation()}
            href={waLink(`Hi Alpanoes, please tell me when "${p.name}" is back in stock.`)}>Notify me on WhatsApp</a>
        ) : (
          <button className="btn primary full" onClick={e => { e.stopPropagation(); onAdd(); }}>Add to cart</button>
        )}
      </div>
    </article>
  );
}

function ModalHead({ title, onClose }: { title: string; onClose: () => void }) {
  return <div className="modal-head"><h2>{title}</h2><button className="x" onClick={onClose} aria-label="Close">×</button></div>;
}

function ProductDetail({ p, onClose, onAdd, toast }: { p: Product; onClose: () => void; onAdd: () => void; toast: (m: string) => void }) {
  const s = stockInfo(p);
  const g = GRADES[p.grade];
  const out = p.stock <= 0;
  return (
    <div className="modal-card">
      <ModalHead title={CATS[p.cat]} onClose={onClose} />
      <div className="detail">
        <div className="art"><ProductArt cat={p.cat} /><span className={`grade g${p.grade}`}>{g.label}</span></div>
        <div>
          <h2>{p.name}</h2>
          <div className="price"><b>{inr(p.price)}</b><s>{inr(p.mrp)} new</s><span className="off">Save {savings(p)}%</span></div>
          <div className={`stock ${s.cls}`} style={{ marginTop: 4 }}>{s.text}</div>
          <ul>{p.specs.map(x => <li key={x}>{x}</li>)}</ul>
          <div className="grade-box"><b>{g.label}:</b> {g.desc} Covered by our 7-day checking warranty.</div>
          <div className="actions">
            {!out && <button className="btn primary" onClick={onAdd}>Add to cart</button>}
            <a className="btn wa" target="_blank" rel="noopener"
              href={waLink(`Hi Alpanoes, I'm interested in "${p.name}" (${inr(p.price)}). ${out ? "When will it be back in stock?" : "Is it available?"}`)}>
              {out ? "Notify me on WhatsApp" : "Ask about this on WhatsApp"}
            </a>
            <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(location.href).then(() => toast("Product link copied"), () => toast(location.href))}>
              Copy link to share
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CartTotals({ lines, onCheckout, signInFirst }: { lines: { p: Product; qty: number }[]; onCheckout: () => void; signInFirst: boolean }) {
  const t = orderTotals(lines.map(l => ({ price: l.p.price, qty: l.qty })));
  return (
    <>
      {t.shipping ? <div className="note">Add {inr(FREE_SHIPPING_OVER - t.subtotal)} more for free shipping.</div>
        : <div className="note good">You get free shipping.</div>}
      <div className="sum"><span>Subtotal</span><span>{inr(t.subtotal)}</span></div>
      <div className="sum"><span>Shipping</span><span>{t.shipping ? inr(t.shipping) : "Free"}</span></div>
      <div className="sum total"><span>Total</span><span>{inr(t.total)}</span></div>
      <button className="btn primary full" onClick={onCheckout}>
        {signInFirst ? <><GoogleMark /> Sign in with Google to checkout</> : "Checkout"}
      </button>
    </>
  );
}

function Checkout({ lines, onClose, onPlaced }: {
  lines: { id: string; p: Product; qty: number }[]; onClose: () => void; onPlaced: (o: PublicOrder) => void;
}) {
  const auth = useAuthInfo();
  const [saved] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "{}"); } catch { return {}; }
  });
  const [errors, setErrors] = useState<CustomerErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const t = orderTotals(lines.map(l => ({ price: l.p.price, qty: l.qty })));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const { customer, errors: errs } = validateCustomer({ ...data, email: auth.email });
    setErrors(errs);
    if (!customer) return;
    setBusy(true);
    setFormError("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer, payment: data.payment, items: lines.map(l => ({ id: l.id, qty: l.qty })) }),
      });
      const out = await res.json();
      if (!res.ok) {
        setErrors(out.fields ?? {});
        setFormError(out.error ?? "Couldn't place the order. Please try again.");
        return;
      }
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify({ ...customer, email: undefined }));
      onPlaced(out.order);
    } catch {
      setFormError("Couldn't reach the store. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const field = (name: keyof CustomerErrors, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, full = false) => (
    <div className={`field ${full ? "full" : ""}`}>
      <label htmlFor={`f-${name}`}>{label}</label>
      <input id={`f-${name}`} name={name} defaultValue={name === "name" ? (saved.name || auth.name || "") : (saved[name] ?? "")} {...props} />
      {errors[name] && <div className="err">{errors[name]}</div>}
    </div>
  );

  return (
    <div className="modal-card">
      <ModalHead title="Delivery details" onClose={onClose} />
      <form className="modal-body" onSubmit={submit} noValidate>
        {auth.signedIn && auth.email && <div className="note good signed-as"><GoogleMark /> Signed in as {auth.email}</div>}
        <div className="form">
          {field("name", "Full name", { autoComplete: "name" })}
          {field("phone", "WhatsApp number", { inputMode: "numeric", maxLength: 10, placeholder: "10-digit mobile", autoComplete: "tel-national" })}
          {field("address", "Address", { placeholder: "House no, street, area", autoComplete: "street-address" }, true)}
          {field("city", "City", { autoComplete: "address-level2" })}
          {field("pincode", "Pincode", { inputMode: "numeric", maxLength: 6, autoComplete: "postal-code" })}
          <div className="field full">
            <label htmlFor="f-state">State</label>
            <select id="f-state" name="state" defaultValue={saved.state || "Tamil Nadu"}>
              {STATES.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="field full">
            <label>Payment</label>
            <div className="radio-row">
              {(["UPI", "Cash on Delivery"] as Payment[]).map((pay, i) => (
                <label key={pay}>
                  <input type="radio" name="payment" value={pay} defaultChecked={i === 0} />
                  <span>{pay}<small>{pay === "UPI" ? "Alpanoes sends UPI details on WhatsApp after confirming stock" : "Pay the courier when it arrives"}</small></span>
                </label>
              ))}
            </div>
          </div>
          <div className="full">
            {lines.map(l => <div className="sum" key={l.id}><span>{l.qty} × {l.p.name}</span><span>{inr(l.p.price * l.qty)}</span></div>)}
            <div className="sum"><span>Shipping</span><span>{t.shipping ? inr(t.shipping) : "Free"}</span></div>
            <div className="sum total" style={{ marginTop: 6 }}><span>Total</span><span>{inr(t.total)}</span></div>
          </div>
          {formError && <div className="full error-box">{formError}</div>}
          <button className="btn primary full" type="submit" disabled={busy}>{busy ? "Placing order…" : `Place order · ${inr(t.total)}`}</button>
        </div>
      </form>
    </div>
  );
}

function orderMessage(o: PublicOrder) {
  return [
    "Hi Alpanoes! I placed an order on your website.",
    "",
    `Order ID: ${o.id}`,
    ...o.items.map(i => `• ${i.qty} × ${i.name}: ${inr(i.price * i.qty)}`),
    `Shipping: ${o.shipping ? inr(o.shipping) : "Free"}`,
    `Total: ${inr(o.total)} (${o.payment})`,
    "",
    `Deliver to: ${o.customer.name}, ${o.customer.address}, ${o.customer.city}, ${o.customer.state} ${o.customer.pincode}`,
    `Phone: ${o.customer.phone}`,
  ].join("\n");
}

function Success({ order, onTrack }: { order: PublicOrder; onTrack: () => void }) {
  return (
    <div className="modal-card narrow">
      <div className="success">
        <div className="tick">✓</div>
        <h2>Order placed</h2>
        <div className="oid">{order.id}</div>
        <p className="muted" style={{ margin: "0 0 18px" }}>
          Last step: send the order to Alpanoes on WhatsApp so they can confirm it{order.payment === "UPI" ? " and share UPI payment details" : ""}.
        </p>
        <div style={{ display: "grid", gap: 8 }}>
          <a className="btn wa full" target="_blank" rel="noopener" href={waLink(orderMessage(order))}>Send order on WhatsApp</a>
          <button className="btn outline full" onClick={onTrack}>Track this order</button>
        </div>
      </div>
    </div>
  );
}

function Timeline({ o }: { o: PublicOrder }) {
  if (o.status === "Cancelled") return <div className="note" style={{ marginTop: 14 }}>This order was cancelled. Message Alpanoes on WhatsApp if that&apos;s unexpected.</div>;
  const idx = STATUSES.indexOf(o.status as (typeof STATUSES)[number]);
  const sub: Record<string, string> = {
    New: "Waiting for Alpanoes to confirm stock",
    Confirmed: o.payment === "UPI" ? "Stock confirmed, payment received" : "Stock confirmed",
    Packed: "Tested and packed for dispatch",
    Shipped: o.tracking ? `${o.courier || "Courier"} · Tracking no. ${o.tracking}` : "Handed to the courier",
    Delivered: "Delivered. Enjoy your parts!",
  };
  return (
    <ul className="timeline">
      {STATUSES.map((s, i) => (
        <li key={s} className={`${i <= idx ? "done" : ""} ${i === idx ? "current" : ""}`}>
          {s}{i <= idx && <div className="sub">{sub[s]}</div>}
        </li>
      ))}
    </ul>
  );
}

function OrderSummary({ o }: { o: PublicOrder }) {
  return (
    <>
      <div className="order-line-top"><b>{o.id}</b><span className={`pill ${o.status}`}>{o.status}</span></div>
      <div className="muted small">
        {new Date(o.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} ·{" "}
        {o.items.map(i => `${i.qty} × ${i.name}`).join(", ")} · {inr(o.total)}
      </div>
    </>
  );
}

function Track({ onClose, initialId = "", initialPhone = "" }: { onClose: () => void; initialId?: string; initialPhone?: string }) {
  const [id, setId] = useState(initialId);
  const [phone, setPhone] = useState(initialPhone);
  const [result, setResult] = useState<{ order?: PublicOrder; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (oid: string, ph: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/track?${new URLSearchParams({ id: oid, phone: ph })}`, { cache: "no-store" });
      setResult(await res.json());
    } catch {
      setResult({ error: "Couldn't reach the store. Please try again." });
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- look up straight away when opened from a new order
    if (initialId && initialPhone) run(initialId, initialPhone);
  }, [initialId, initialPhone, run]);

  return (
    <div className="modal-card narrow">
      <ModalHead title="Track your order" onClose={onClose} />
      <form className="modal-body" onSubmit={e => { e.preventDefault(); run(id, phone); }}>
        <div className="form">
          <div className="field"><label htmlFor="t-id">Order ID</label><input id="t-id" value={id} onChange={e => setId(e.target.value)} placeholder="ALP-1001" /></div>
          <div className="field"><label htmlFor="t-ph">Phone number</label><input id="t-ph" value={phone} onChange={e => setPhone(e.target.value)} inputMode="numeric" maxLength={10} /></div>
          <button className="btn primary full" type="submit" disabled={busy}>{busy ? "Checking…" : "Check status"}</button>
        </div>
        {result?.error && <div className="note" style={{ marginTop: 14 }}>{result.error}</div>}
        {result?.order && <div style={{ marginTop: 16 }}><OrderSummary o={result.order} /><Timeline o={result.order} /></div>}
      </form>
    </div>
  );
}

function MyOrders({ onClose }: { onClose: () => void }) {
  const [orders, setOrders] = useState<PublicOrder[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/orders", { cache: "no-store" })
      .then(r => r.json())
      .then(d => { if (d.orders) setOrders(d.orders); else setError(d.error ?? "Couldn't load your orders."); })
      .catch(() => setError("Couldn't load your orders."));
  }, []);
  return (
    <div className="modal-card narrow">
      <ModalHead title="My orders" onClose={onClose} />
      <div className="modal-body">
        {error && <div className="note">{error}</div>}
        {!orders && !error && <div className="muted">Loading…</div>}
        {orders && !orders.length && <div className="note">You haven&apos;t placed any orders yet.</div>}
        {orders?.map(o => (
          <div key={o.id} className="my-order">
            <button className="my-order-btn" onClick={() => setOpen(open === o.id ? null : o.id)} aria-expanded={open === o.id}>
              <OrderSummary o={o} />
            </button>
            {open === o.id && <Timeline o={o} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3Z" /></svg>
  );
}
