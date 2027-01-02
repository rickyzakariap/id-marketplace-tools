# id-marketplace-tools

Tools for Indonesian marketplace sellers. Automated project builder powered by cron.

## Projects

| # | Name | Type | Tech | Description |
|---|------|------|------|-------------|
| 1 | [01-marketplace-fee-calculator](01-marketplace-fee-calculator/) | CLI | Node.js | Calculate net profit after fees across 6 marketplaces |
| 2 | [02-listing-seo-analyzer](02-listing-seo-analyzer/) | Web | Node.js + Express + Tailwind | Analyze and optimize product listing SEO |
| 3 | [03-review-sentiment-analyzer](03-review-sentiment-analyzer/) | Web | Node.js + Express | Analyze review sentiment with themes and insights |
| 4 | [04-fee-breakdown-calculator](04-fee-breakdown-calculator/) | CLI | Python | Fee breakdown calculator for 6 marketplaces with comparison |
| 5 | [05-review-extension](05-review-extension/) | Extension | Chrome MV3 + Express + Supabase | Shopee/Tokopedia review scraper and sentiment analyzer |
| 6 | [06-dropship-calculator](06-dropship-calculator/) | Web | Python (stdlib) | Dropship margin calculator across 6 marketplaces |
| 7 | [07-listing-description-generator](07-listing-description-generator/) | Web | Go + Tailwind | Generate marketplace-specific product descriptions |
| 8 | [08-komplain-response-generator](08-komplain-response-generator/) | Web | Python (stdlib) | Generate professional complaint responses for marketplace sellers |
| 9 | [09-profit-tracker](09-profit-tracker/) | Web | Python (stdlib + sqlite3) | Track real profit across marketplaces with fee breakdown |
| 10 | [10-stock-alert-dashboard](10-stock-alert-dashboard/) | Web | Go 1.26 | Visual stock alerts and inventory tracking for multi-marketplace sellers |
| 11 | [11-shipping-cost-estimator](11-shipping-cost-estimator/) | Web | Node.js + Express | Estimate and compare shipping costs across Indonesian couriers |
| 12 | [12-supplier-scorer](12-supplier-scorer/) | Web | Go 1.26 | Score and rank suppliers on 6 dimensions with auto-grading |
| 13 | [13-competitor-price-monitor](13-competitor-price-monitor/) | Web | Node.js + Express | Track competitor prices across marketplaces with history charts |
| 14 | [14-promo-cost-calculator](14-promo-cost-calculator/) | Web | Go 1.26 | Calculate real cost of promotions across marketplaces |
| 15 | [15-keyword-research-tool](15-keyword-research-tool/) | Web | Python (stdlib) | Generate and analyze marketplace keywords for Indonesian sellers |
| 16 | [16-listing-consistency-checker](16-listing-consistency-checker/) | Web | Node.js + Express | Check listing consistency across marketplaces |
| 17 | [17-price-optimizer](17-price-optimizer/) | Web | Go 1.26 | Price recommendations based on category and marketplace |
| 18 | [18-image-optimizer](18-image-optimizer/) | Web | Python (stdlib) | Optimize product images for marketplace requirements |
| 19 | [19-komplain-tracker](19-komplain-tracker/) | Web | Go 1.26 | Track complaints with SLA monitoring and follow-up |
| 20 | [20-stock-sync-checker](20-stock-sync-checker/) | Extension | Chrome MV3 | Compare listed stock vs actual stock across marketplaces, flag oversell risk |
| 21 | [21-harbolnas-calendar](21-harbolnas-calendar/) | Web | Python (stdlib) | Promo event calendar with countdown and prep checklists |
| 22 | [22-pph22-tax-calculator](22-pph22-tax-calculator/) | Web | Go 1.26 | PPh 22 e-commerce tax calculator with policy status and exemption checker |
| 23 | [23-umkm-service-fee-checker](23-umkm-service-fee-checker/) | Web | Node.js + Express | Check eligibility for 50% marketplace service fee discount (effective 25 Oct 2026, Kepmen UMKM 398/2026) and estimate savings |
| 24 | [24-nib-deadline-checker](24-nib-deadline-checker/) | Web | Python (stdlib) | Check NIB deadline for marketplace sellers (Permendag 19/2026) with countdown and OSS guide |
| 25 | [25-pph22-refund-tracker](25-pph22-refund-tracker/) | Web | Go 1.26 | Track PPh 22 refund from marketplaces (postponed Aug 2026): status window, per-platform schedule, refund estimate |
| 26 | [26-omzet-gabungan-tracker](26-omzet-gabungan-tracker/) | Web | Node.js + Express | Track combined omzet across all marketplaces vs Rp 500jt tax-free threshold (DJP accumulates omzet), PPh 22 estimate |
| 27 | [27-tiktok-komisi-calculator](27-tiktok-komisi-calculator/) | Web | Python (stdlib) | Calculate TikTok Shop dynamic commission old vs new (18 May 2026, cap Rp40rb->Rp650rb) with margin impact, reco price, Shopee 2026 fee comparison |
| 28 | [28-toco-migration-calculator](28-toco-migration-calculator/) | Web | Node.js + Express | Compare net profit selling on Toco (0% commission) vs 6 marketplaces, with traffic reality check and break-even volume |
| 29 | [29-dana-tertahan-tracker](29-dana-tertahan-tracker/) | Web | Node.js + Express | Track marketplace balances frozen or withheld by platforms (TikTok Shop Rp 3T case), with saga timeline, escalation checklist, CSV export |
| 30 | [30-hak-tolak-seller](30-hak-tolak-seller/) | Web | Go 1.26 | Check seller right to reject unilateral marketplace policy changes (Permendag 19/2026), generate formal objection letter, track cases |
| 31 | [31-biaya-retur-tracker](31-biaya-retur-tracker/) | Web | Python (stdlib) | Calculate real loss per return (product, shipping both ways, packaging), sales needed to cover it, return policy per marketplace, track return disputes with evidence checklist |
| 32 | [32-fmcg-trend-analyzer](32-fmcg-trend-analyzer/) | Web | Node.js + Express | FMCG e-commerce category trend dashboard (Compas S1 2026): value/volume growth per category, platform dominance, top movers, keep-pace calculator |
| 33 | [33-kanal-sendiri-vs-marketplace](33-kanal-sendiri-vs-marketplace/) | Web | Go 1.26 | Compare real profit selling on marketplace vs own channel (WhatsApp/IG/website): fees vs gateway cost, break-even units, verdict stay/leave/both lose money |
| 34 | [34-insentif-permen-2026](34-insentif-permen-2026/) | Web | Python (stdlib) | Check eligibility for 50% marketplace service fee discount (Permen UMKM 3/2026, effective 25 Oct 2026): exclusions, savings per marketplace, SAPA UMKM steps, objection letter generator |
| 35 | [35-program-diskon-checker](35-program-diskon-checker/) | Web | Node.js + Express | Check margin after marketplace discount programs (flash sale, voucher, free ongkir): verdict safe/thin/loss, pricing buffer price to stay profitable, seller center audit checklist |
| 36 | [36-biaya-total-marketplace](36-biaya-total-marketplace/) | Web | Node.js + Express | All-in seller cost calculator: stack commission, free shipping, ads, affiliate, order processing, logistics, packaging and returns into one total cost %, verdict and target price |
| 37 | [37-pemulih-toko](37-pemulih-toko/) | Web | Node.js + Express | Store recovery assistant for suspended shops, locked NIK, hijacked accounts and identity abuse: loss estimate, evidence checklist and appeal letter generator |
| 38 | [38-pelacak-poin-penalti](38-pelacak-poin-penalti/) | Web | Node.js + Express | Track marketplace penalty points, tier consequences, appeal deadlines, quarterly reset, reappearing points after a successful appeal, and generate follow-up letters |
| 39 | [39-pelacak-tenggat-halal](39-pelacak-tenggat-halal/) | Web | Node.js + Express | Track mandatory halal certification deadlines by product category, business scale and origin (PP 40/2026), check SEHATI self-declare eligibility, preparation timeline, documents and readiness score |
| 40 | [40-klaim-paket-hilang](40-klaim-paket-hilang/) | Web | Node.js + Express | Calculate net loss when a package is lost or damaged, compare compensation with item value, score 13 evidence items, track claim age and generate a claim letter |
| 41 | [41-banding-produk-diblokir](41-banding-produk-diblokir/) | Web | Node.js + Express | Appeal a removed or misclassified product: estimate lost profit and stuck stock, score argument strength and 13 evidence items, track cases and generate a manual review letter |
| 42 | [42-pelacak-kunci-promosi](42-pelacak-kunci-promosi/) | Web | Node.js + Express | Track locked vouchers and promos without penalty points: estimate lost profit, score the indication and 13 evidence items, track cases and generate an unlock request letter |
| 43 | [43-pelacak-ulasan-palsu](43-pelacak-ulasan-palsu/) | Web | Node.js + Express | Track suspected fake 1-star review attacks: rating and profit impact, 120-day edit window, 10 indicators, 13 evidence items, case log, CSV export and review investigation letter |
| 44 | [44-pemeriksa-faktur-pajak](44-pemeriksa-faktur-pajak/) | Web | Node.js + Express | Check marketplace tax invoice readiness (Shopee from Nov 2026): data checklist, estimated PPN/DPP, day 12/15 deadlines, document separation, monthly case log, CSV export and inquiry letter |
| 45 | [45-pemeriksa-kampanye-sepihak](45-pemeriksa-kampanye-sepihak/) | Web | Node.js + Express | Audit suspected unauthorized campaign enrollment (TikTok Shop Voucher Boost case, Oct 2026): price impact, 10 indicators, 13 evidence items, case log, CSV export and registration audit letter |
| 46 | [46-pemeriksa-pesanan-cod](46-pemeriksa-pesanan-cod/) | Web | Node.js + Express | Check risky COD orders before shipping (Shopee fake COD case, Oct 2026): profit and worst-case loss, COD caps, claim estimate, 12 risk signals, 13 evidence items, 1x24h and 7-day deadlines, case log, CSV export and three letters |
| 47 | [47-pemeriksa-potongan-pesanan](47-pemeriksa-potongan-pesanan/) | Web | Node.js + Express | Audit canceled and returned order deductions (TikTok Shop case, Oct 2026): actual vs policy commission, processing fee, shipping and refund, overcharge and monthly leak, 19 indicators, 13 evidence items, case log, CSV export and three letters |
| 48 | [48-pemeriksa-realisasi-diskon](48-pemeriksa-realisasi-diskon/) | Web | Node.js + Express | Audit whether the 50% UMK service fee discount is actually reflected in settlements (effective 25 Oct 2026, Kepmen UMKM 398/2026): expected vs charged fee, annual leak, SAPA UMKM verification phases, 20 indicators, 13 evidence items, case log, CSV export and three letters |
| 49 | [49-pemeriksa-pajak-digital](49-pemeriksa-pajak-digital/) | Web | Node.js + Express | Separate SPP-TDLN PPN on foreign digital purchases from 0.5% marketplace PPh 22 (DJP clarification, 9 Nov 2026 confusion): classify PMSE, SPP-TDLN, transfer and unresolved items, editable 11% estimate, annual cost and PKP credit, 10 evidence items, case log, CSV export and three letters |
| 50 | [50-pemeriksa-refund-tanpa-retur](50-pemeriksa-refund-tanpa-retur/) | Web | Node.js + Express | Audit refunds paid while goods are not returned, come back empty, or arrive damaged (Shopee return-damage complaint, 5 Nov 2026): normal vs actual cash, loss ratio, goods condition, 12 process signals, 13 evidence items, case log, CSV export and three letters |
| 51 | [51-pemeriksa-tenggat-banding-retur](51-pemeriksa-tenggat-banding-retur/) | Web | Node.js + Express | Check the 7-day return appeal window for TikTok Shop by Tokopedia (policy updates 27 Oct to 5 Nov 2026): deadline and days left, Mall 15-day return window, required unboxing and packing videos per reason, 16 evidence items, 24-hour additional info limit, case log, CSV export and three letters |
| 52 | [52-pemeriksa-take-rate](52-pemeriksa-take-rate/) | Web | Node.js + Express | Compare actual marketplace take rate with Cube Q2 2026 benchmarks by platform and category (Databoks, 6 Nov 2026): gap in points and rupiah, all-in deduction context, 14 signals, 11 evidence items, case log, CSV export and three letters |
| 53 | [53-pemeriksa-kesiapan-sni](53-pemeriksa-kesiapan-sni/) | Web | Node.js + Express | Check SNI document readiness for 8 mandatory products (Kemenperin via UKMINDONESIA.ID, 9 Nov 2026): per-role critical evidence, stuck stock value, verdict, obligations, 14 evidence items, case log, CSV export and three letters |
| 54 | [54-pemeriksa-resi-fiktif](54-pemeriksa-resi-fiktif/) | Web | Node.js + Express | Audit courier tracking for fake ATS and unilateral returns (Media Konsumen case, 10 Nov 2026): 1-minute ATS and 34-minute return detection, cash and profit loss, 10 timing signals, 12 evidence items, case log, CSV export and three letters |
| 55 | [55-pemeriksa-tuduhan-pesanan-fiktif](55-pemeriksa-tuduhan-pesanan-fiktif/) | Web | Node.js + Express | Audit fake-order and subsidy-abuse accusations (TikTok Shop Tokopedia case, 12 Nov 2026): balance at risk, lost profit, defense score, 13 process signals, 13 evidence items, balance-restoration tracking, case log, CSV export and three letters |
| 56 | [56-kalkulator-stok-mati](56-kalkulator-stok-mati/) | Web | Node.js + Express | Calculate capital tied in dead stock, monthly holding cost, break-even discount, and liquidation scenario |
| 57 | [57-pemeriksa-efisiensi-iklan](57-pemeriksa-efisiensi-iklan/) | Web | Node.js + Express | Audit ad efficiency: ROAS, ACOS, CPA, break-even ROAS from margin, wasted budget, and profit-target budget plan |
| 58 | [58-kalkulator-biaya-pinjaman-modal](58-kalkulator-biaya-pinjaman-modal/) | Web | Node.js + Express | Calculate loan cost for restocking: flat vs effective interest, upfront fees, installment burden, safe principal, and offer comparison |
| 59 | [59-pemeriksa-kesiapan-stok-kampanye](59-pemeriksa-kesiapan-stok-kampanye/) | Web | Node.js + Express | Check stock readiness for campaign demand spikes: coverage, stockout loss, restock deadline, quantity, cash need, and uplift scenarios |
| 60 | [60-pemeriksa-ongkir-volumetrik](60-pemeriksa-ongkir-volumetrik/) | Web | Node.js + Express | Audit courier volumetric billing: chargeable weight, volume overcharge, tier limits, divisor comparison, and packaging savings |
| 61 | [61-pemantau-tenggat-kirim](61-pemantau-tenggat-kirim/) | Extension | Manifest V3 | Monitor marketplace order dispatch deadlines with countdown, risk status, packing start time, penalty estimate, CSV import and export, and toolbar badge |
| 62 | [62-kalkulator-harga-grosir](62-kalkulator-harga-grosir/) | Web | Node.js + Express | Build tiered wholesale prices with per-tier margin, minimum target price, break-even quantity, and retail comparison |
| 63 | [63-kalkulator-biaya-cicilan](63-kalkulator-biaya-cicilan/) | CLI | Go | Calculate seller-borne installment and paylater fees per payment method with net profit, margin, and required price |
| 64 | [64-kalkulator-harga-bundling](64-kalkulator-harga-bundling/) | CLI | Python | Calculate bundle profit, minimum price, per-item contribution, and comparison with selling separately |
| 65 | [65-kalkulator-biaya-live-selling](65-kalkulator-biaya-live-selling/) | Web | Node.js + Express | Calculate live selling session profit after host, affiliate, ads, samples, HPP, and platform fees |
| 66 | [66-kalkulator-hpp-produksi](66-kalkulator-hpp-produksi/) | CLI | Go | Calculate production cost per unit from recipe ingredients, waste, batch yield, labor, overhead, packaging, margin, and recommended price |
| 67 | [67-kalkulator-ambang-gratis-ongkir](67-kalkulator-ambang-gratis-ongkir/) | CLI | Python | Calculate the minimum free shipping threshold that keeps the margin target, with monthly program cost and shipping sensitivity |
| 68 | [68-pelacak-kedaluwarsa-stok](68-pelacak-kedaluwarsa-stok/) | Extension | Manifest V3 | Track stock batch expiry dates, sell-through before expiry, potential loss, safe discount limit, and toolbar badge |
| 69 | [69-kalkulator-modal-kerja-pencairan](69-kalkulator-modal-kerja-pencairan/) | Web | Node.js + Express | Calculate working capital tied by marketplace payout delays: minimum cash, safe volume, and payout delay scenarios |
| 70 | [70-kalkulator-biaya-gudang](70-kalkulator-biaya-gudang/) | CLI | Go | Calculate warehouse cost per month, per order, and per unit, check space capacity, and compare with 3PL fulfillment |
| 71 | [71-kalkulator-biaya-pencairan-saldo](71-kalkulator-biaya-pencairan-saldo/) | CLI | Python | Calculate marketplace withdrawal fees, minimum amount per withdrawal, and schedule comparison |
| 72 | [72-pelacak-piutang-grosir](72-pelacak-piutang-grosir/) | Extension | Manifest V3 | Track wholesale reseller invoices with aging, overdue, allowance, DSO, and reminder letter |
| 73 | [73-pemeriksa-biaya-garansi](73-pemeriksa-biaya-garansi/) | Web | Node.js + Express | Calculate warranty claim cost per unit, reserve target, reserve gap, max claim rate at target margin, and claim rate scenarios |
| 74 | [74-kalkulator-titik-pesan-ulang](74-kalkulator-titik-pesan-ulang/) | CLI | Go | Calculate safety stock, reorder point, order quantity, and inventory cost from demand variability and lead time |
| 75 | [75-pemeriksa-selisih-stok-opname](75-pemeriksa-selisih-stok-opname/) | CLI | Python | Calculate stock opname variance, loss value, shrinkage rate, annual projection, and units to recover |
| 76 | [76-penggabung-ekspor-pesanan](76-penggabung-ekspor-pesanan/) | Extension | Manifest V3 | Merge marketplace order exports, drop duplicates, and check payout differences |
| 77 | [77-pemeriksa-margin-varian](77-pemeriksa-margin-varian/) | Web | Node.js + Express | Audit per-variant margin after platform fees, HPP, packaging, returns, and allocated ads, with break-even price, target price, and price scenarios |
| 78 | [78-kalkulator-kapasitas-packing](78-kalkulator-kapasitas-packing/) | CLI | Rust | Calculate packing capacity, surge backlog, packers needed, overtime cost, and labor cost per order |
| 79 | [79-kalkulator-komisi-afiliasi](79-kalkulator-komisi-afiliasi/) | CLI | Rust | Calculate affiliate commission limits, per-order net profit, and creator sample ROI |
| 80 | [80-kalkulator-titik-impas-toko](80-kalkulator-titik-impas-toko/) | CLI | Rust | Calculate monthly fixed cost break-even, daily order target, and profit target at current volume |
| 81 | [81-kalkulator-nilai-pelanggan-ulang](81-kalkulator-nilai-pelanggan-ulang/) | CLI | Rust | Calculate repeat customer lifetime value, CAC payback, maximum acquisition cost, and repeat rate scenarios |
| 82 | [82-kalkulator-harga-ekspor](82-kalkulator-harga-ekspor/) | Web | Node.js + Express | Calculate cross-border selling price after currency, fees, international shipping, import tax, returns, and compare with domestic profit |
| 83 | [83-kalkulator-biaya-kemasan](83-kalkulator-biaya-kemasan/) | CLI | Go | Compare packaging material cost against transit damage cost, with monthly savings, break-even damage rate, and packaging budget |
| 84 | [84-kalkulator-kerugian-salah-harga](84-kalkulator-kerugian-salah-harga/) | CLI | Rust | Calculate cash loss from a wrongly set low price, recovery orders, cancel versus honor cost, and safe discount limit |
| 85 | [85-kalkulator-hpp-rata-rata](85-kalkulator-hpp-rata-rata/) | CLI | Python | Calculate moving average inventory cost, COGS, gross margin, ending stock value, minimum price, and FIFO comparison |
| 86 | [86-pemeriksa-kata-terlarang](86-pemeriksa-kata-terlarang/) | Extension | Manifest V3 | Check listing titles and descriptions for risky claims, outside contact, and counterfeit wording before upload |
| 87 | [87-kalkulator-retur-supplier](87-kalkulator-retur-supplier/) | CLI | Go | Calculate supplier return claims for defective stock: expected recovery, net loss, break-even approval rate, and sell-as-defect price |
| 88 | [88-kalkulator-alokasi-stok](88-kalkulator-alokasi-stok/) | CLI | Go | Allocate limited stock across marketplaces by sales velocity, minimum display stock, and buffer days with per-channel status |
| 89 | [89-kalkulator-asuransi-pengiriman](89-kalkulator-asuransi-pengiriman/) | CLI | Rust | Decide whether shipping insurance pays off: premium, expected claims, break-even risk, and monthly cost comparison |
| 90 | [90-kalkulator-biaya-setor-paket](90-kalkulator-biaya-setor-paket/) | CLI | Python | Compare self drop-off vs courier pickup: fuel, parking, toll, time value, per-package cost, break-even, and time value scenarios |
| 91 | [91-pemeriksa-kesiapan-tutup-toko](91-pemeriksa-kesiapan-tutup-toko/) | Extension | Manifest V3 | Check temporary store closure readiness, lost profit, saved cost, recovery target, and action timeline |
| 92 | [92-pembuat-ekspor-update-massal](92-pembuat-ekspor-update-massal/) | Web | Node.js + Express | Build bulk price and stock update CSV with SKU validation, break-even price, margin guard, and safe-only export |
| 94 | [94-kalkulator-prioritas-restock](94-kalkulator-prioritas-restock/) | CLI | Go | Allocate limited restock budget across SKUs by stock need, margin, and capital turnover |
| 95 | [95-kalkulator-dampak-kenaikan-hpp](95-kalkulator-dampak-kenaikan-hpp/) | CLI | Rust | Calculate margin impact of HPP and cost increases, price targets, and absorption scenarios |
| 96 | [96-kalkulator-biaya-label](96-kalkulator-biaya-label/) | CLI | Python | Compare thermal label printer vs A4 sticker sheets: cost per label, monthly savings, break-even volume, and payback |
| 97 | [97-pemeriksa-setoran-konsinyasi](97-pemeriksa-setoran-konsinyasi/) | Extension | Manifest V3 | Audit consignment settlement: compare net proceeds, cash received, unit accountability, damage loss, and payment aging |
| 98 | [98-kalkulator-kirim-ulang](98-kalkulator-kirim-ulang/) | Web | Node.js + Express | Calculate reship vs refund for failed deliveries: sunk cost, expected profit, break-even success rate, buyer fee, and scenarios |
| 99 | [99-kalkulator-negosiasi-supplier](99-kalkulator-negosiasi-supplier/) | CLI | Go | Compare supplier price and MOQ offers against current terms: margin, extra capital, monthly benefit, capital cost, and verdict |
| 100 | [100-kalkulator-target-rating](100-kalkulator-target-rating/) | CLI | Rust | Plan reviews needed for a store rating target with follow-up cost, time, and 1-star buffer |
| 100 | [100-kalkulator-gabung-paket](100-kalkulator-gabung-paket/) | CLI | Python | Calculate net savings from combining multiple orders into one shipment after packaging, handling, and risk reserve |
| 100 | [100-pemeriksa-harga-coret](100-pemeriksa-harga-coret/) | Extension | Manifest V3 | Audit strikethrough price and discount claims against 30-day low, margin, break-even, and target price |
| 100 | [100-kalkulator-refund-sebagian](100-kalkulator-refund-sebagian/) | Web | Node.js + Express | Compare partial refund vs full return: net profit, break-even refund limit, and scenarios |
| 101 | [101-kalkulator-target-traffic](101-kalkulator-target-traffic/) | CLI | Rust | Calculate traffic or conversion needed for a monthly revenue target with ad cost limit and scenarios |

## Checks

Run these before opening a pull request:

```bash
scripts/check-readme-sync.sh
scripts/check-tool-conventions.sh 50-pemeriksa-refund-tanpa-retur
scripts/check-all.sh            # audit every tool; add --strict to fail on violations
```

CI runs the README sync check on every pull request and push to `main`, then runs the
convention check and tests for changed tool folders.

## Contributing

Feel free to open issues, submit PRs, or suggest new tools. Any contribution is welcome.

## License

[MIT](LICENSE)
