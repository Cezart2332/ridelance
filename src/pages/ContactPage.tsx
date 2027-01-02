import { SitePage } from '../components/site/SitePage'
import { OfficeBookingCalendar, OFFICE_ADDRESS } from '../components/office/OfficeBookingCalendar'
import { Button, Field, Input, Textarea } from '../components/dashboard/pfa-ui'
import { staticPageSeo, usePageSeo } from '../seo/pageSeo'

const contactEmails = [
  {
    email: 'contact@ridelance.ro',
    text: 'Pentru întrebări generale despre platformă, suport, informații administrative sau alte solicitări legate de utilizarea Ridelance.',
  },
  {
    email: 'sales@ridelance.ro',
    text: 'Pentru întrebări despre abonamente, oferte, activarea serviciilor, colaborări și oportunități comerciale.',
  },
]

const TITLE = 'Contact'
const SUBTITLE =
  'Dacă ai întrebări despre platformă, abonamente, zona fiscală sau o posibilă colaborare, trimite-ne un mesaj sau programează direct o vizită la biroul nostru. Revenim către tine cât mai curând posibil.'

export function ContactPage() {
  usePageSeo(staticPageSeo(TITLE, '/contact', SUBTITLE))
  return (
    <SitePage thin="Vorbește" bold="cu noi." photo="boulevard">
      <section className="s-section">
        <div className="s-container">
          <div className="s-grid s-grid--2 s-contact">
            <div className="p-stack">
              <div className="s-contact__head">
                <h2 className="s-h3">Trimite-ne un mesaj</h2>
              </div>
              <form className="s-card p-stack" onSubmit={(e) => e.preventDefault()}>
                <Field label="Nume complet" htmlFor="contact-name">
                  <Input id="contact-name" placeholder="Nume complet" autoComplete="name" />
                </Field>
                <Field label="Adresă de email" htmlFor="contact-email">
                  <Input id="contact-email" type="email" placeholder="Adresă de email" autoComplete="email" />
                </Field>
                <Field label="Mesajul tău" htmlFor="contact-message">
                  <Textarea id="contact-message" rows={6} placeholder="Mesajul tău" />
                </Field>
                <div>
                  <Button type="submit" variant="primary" size="lg">
                    Trimite mesajul
                  </Button>
                </div>
              </form>
            </div>

            <div className="p-stack">
              <div className="s-contact__head">
                <h2 className="s-h3">Programează o vizită la birou</h2>
                <p className="p-muted">{`Luni – Vineri, 09:00 – 17:00 · vizite de 30 de minute · ${OFFICE_ADDRESS}.`}</p>
              </div>
              <OfficeBookingCalendar embedded />
            </div>
          </div>

          <div className="s-mails">
            {contactEmails.map((item) => (
              <a key={item.email} href={`mailto:${item.email}`}>
                <strong>{item.email}</strong>
                {item.text}
              </a>
            ))}
          </div>
        </div>
      </section>
    </SitePage>
  )
}
