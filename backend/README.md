# Prompt caching API: Express + DeepSeek + LangChain

Needs Node 20.6+.

    cd backend
    npm install
    cp .env.example .env   # add your key
    npm run dev

    curl -X POST localhost:3000/api/chat -H 'Content-Type: application/json' \
      -d '{"question":"How fast do orders ship in region 3?"}'

    curl -X POST localhost:3000/api/eval   # takes about 40s+, makes 12 paid calls

Caching does not reduce the number of tokens. It makes repeated input tokens cheaper.
The eval endpoint has no auth: protect it before deploying.
