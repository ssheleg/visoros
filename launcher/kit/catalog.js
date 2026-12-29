const visorCatalog = {
  "version": "visor.kit/1",
  "blocks": [
    {"kind":"clocks","purpose":"Compare three time zones before a call","source":"local"},
    {"kind":"countdown","purpose":"Count days to a deadline","source":"local"},
    {"kind":"habit","purpose":"Mark progress for each day this week","source":"local"},
    {"kind": "today", "purpose": "Plan the day and see the next open task", "source": "local"},
    {"kind": "focus", "purpose": "Start a timed work session", "source": "local"},
    {"kind": "agent", "purpose": "Ask for help or run a command", "source": "local"},
    {"kind": "routines", "purpose": "Schedule reminders and inspect runs", "source": "local"},
    {"kind": "note", "purpose": "Keep a short note on this desk", "source": "local"},
    {"kind": "count", "purpose": "Track a habit one tap at a time", "source": "local"},
    {"kind": "weather", "purpose": "Choose a city for the forecast", "source": "network"},
    {"kind": "board", "purpose": "Connect a project snapshot", "source": "file"},
    {"kind": "chart", "purpose": "Follow a selected project metric", "source": "file"},
    {"kind": "instrument", "purpose": "Import a chart panel as JSON", "source": "file"},
    {"kind": "hub", "purpose": "Review projects and prepare chat drafts", "source": "profile"},
    {"kind": "inbox", "purpose": "Choose a Telegram account widget", "source": "android"},
    {"kind": "pin", "purpose": "Pin an installed app", "source": "android"},
    {"kind": "system", "purpose": "Check battery, memory and storage", "source": "device"},
    {"kind": "gadgets", "purpose": "Inspect connected devices", "source": "device"},
    {"kind": "server", "purpose": "Plan services for a home server", "source": "device"},
    {"kind": "journal", "purpose": "Read events from this session", "source": "local"}
  ],
  "desks": [
    {"id": "daily", "title": "Day plan", "blocks": ["today", "focus", "agent", "routines"]},
    {"id": "project", "title": "Project desk", "blocks": ["board", "today", "agent", "hub"]},
    {"id": "lab", "title": "Device lab", "blocks": ["system", "gadgets", "server", "journal"]},
    {"id": "rhythm", "title": "My rhythm", "blocks": ["clocks", "countdown", "habit", "focus"]},
    {"id": "field", "title": "Field notes", "blocks": ["weather", "note", "count", "focus"]}
  ],
  "components": [
    {"kind":"trend","title":"Trend","purpose":"Change over time","min":2,"max":48,"width":"full","example":{"title":"Latency","values":[28,27,22,25,16,19,17,14],"unit":"ms"}},
    {"kind":"bars","title":"Bars","purpose":"Compare categories","min":1,"max":8,"width":"full","example":{"title":"Requests","values":[18,30,7],"labels":["API","Web","Files"]}},
    {"kind":"ring","title":"Ring","purpose":"Shares of a total","min":2,"max":6,"width":"half","example":{"title":"Jobs","values":[6,2,1],"labels":["Passed","Waiting","Retry"]}},
    {"kind":"gauge","title":"Gauge","purpose":"Progress to a limit","min":1,"max":1,"width":"half","example":{"title":"Charge","values":[68],"max":100,"unit":"%"}}
  ],
  "templates": [
    {"id":"release","title":"Release","description":"Delivery, tests and open issues","widgets":[
      {"kind":"trend","title":"Build time","unit":"min","values":[16,18,14,12,15,12,14,11,8,7]},
      {"kind":"ring","title":"Checks","labels":["Passed","Pending","Failed"],"values":[36,5,1]},
      {"kind":"gauge","title":"Milestone","unit":"%","values":[82]},
      {"kind":"bars","title":"Open issues","labels":["UI","API","Android","QA"],"values":[3,7,5,2]}
    ]},
    {"id":"server","title":"Home node","description":"Response time, disk and workload","widgets":[
      {"kind":"trend","title":"Response time","unit":"ms","values":[44,38,27,37,48,55,31,24,28,21,26,19]},
      {"kind":"gauge","title":"Storage used","unit":"GB","max":128,"values":[79]},
      {"kind":"ring","title":"Services","labels":["Active","Idle","Stopped"],"values":[6,3,1]},
      {"kind":"bars","title":"Queued jobs","labels":["Photo sync","Library","Copies"],"values":[18,7,3]}
    ]},
    {"id":"focus","title":"Focus","description":"Weekly rhythm and time allocation","widgets":[
      {"kind":"bars","title":"Focus by day","unit":"min","labels":["Mon","Tue","Wed","Thu","Fri"],"values":[90,120,105,165,80]},
      {"kind":"gauge","title":"Today's goal","unit":"min","values":[80],"max":120},
      {"kind":"ring","title":"Sessions","labels":["Build","Read","Plan"],"values":[4,2,1]}
    ]},
    {"id":"sensors","title":"Sensor array","description":"Temperature range, charge and signal","widgets":[
      {"kind":"trend","title":"Room temperature","unit":"°C","values":[22,22,23,24,25,23,22,21],"low":[18,18,19,18,19,20,19,18]},
      {"kind":"gauge","title":"Battery","unit":"%","values":[71]},
      {"kind":"gauge","title":"Humidity","unit":"%","values":[49]},
      {"kind":"trend","title":"Signal strength","unit":"dBm","values":[-62,-58,-65,-63,-57,-54,-55,-52]}
    ]}
  ]
};
