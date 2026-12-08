import CalendarPanel from '../components/CalendarPanel'

export default function CalendarPage() {
  return (
    <section className="route-page">
      <div className="route-heading">
        <div>
          <p className="eyebrow">YOUR SCHEDULE</p>
          <h2>Calendar</h2>
          <p className="muted-copy">Review task dates and Gemini’s suggested timing.</p>
        </div>
      </div>
      <div className="calendar-route-layout">
        <CalendarPanel />
        <aside className="panel calendar-note">
          <p className="eyebrow">SCHEDULE NOTES</p>
          <h3>Plan with a little flexibility.</h3>
          <p className="muted-copy">Dates and time blocks are based on the task details analyzed by Gemini. Update a task anytime to refresh its recommendation.</p>
        </aside>
      </div>
    </section>
  )
}
