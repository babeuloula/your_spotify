#!/bin/sh
set -e

if [[ "$NODE_ENV" == "development" ]]
then
    # Modify the dev file
    VAR_PATH="/app/apps/client/public"
else
    # Modify the built file
    VAR_PATH="/app/apps/client/build"
fi

cp "$VAR_PATH/variables-template.js" "$VAR_PATH/variables.js"

if [[ -z "$API_ENDPOINT" ]]
then
    echo "API_ENDPOINT is not defined, web app won't work"
    exit 1
fi

echo "Setting API Endpoint to '$API_ENDPOINT'"
sed -i "s;__API_ENDPOINT__;$API_ENDPOINT;g" "$VAR_PATH/variables.js"

# Optional path prefix the app is served under (e.g. /spotify), without a
# trailing slash; only supported on the built app
BASE_PATH=""
if [[ "$NODE_ENV" != "development" ]] && [[ -n "$CLIENT_BASE_PATH" ]]
then
    BASE_PATH="/${CLIENT_BASE_PATH#/}"
    BASE_PATH="${BASE_PATH%/}"
    if ! echo "$BASE_PATH" | grep -qE '^(/[A-Za-z0-9._~-]+)*$' \
        || echo "$BASE_PATH" | grep -qE '(^|/)\.\.?(/|$)'
    then
        echo "Invalid CLIENT_BASE_PATH '$CLIENT_BASE_PATH', expected something like /spotify"
        exit 1
    fi
fi
sed -i "s;__BASE_PATH__;$BASE_PATH;g" "$VAR_PATH/variables.js"

if [[ "$NODE_ENV" != "development" ]]
then
    # index.html is rewritten below on every start, keep the built version
    # so that changing CLIENT_BASE_PATH between restarts works
    if [[ ! -f "$VAR_PATH/.index.orig.html" ]]
    then
        cp "$VAR_PATH/index.html" "$VAR_PATH/.index.orig.html"
    fi
    cp "$VAR_PATH/.index.orig.html" "$VAR_PATH/index.html"

    # Remove the link created for a previous CLIENT_BASE_PATH
    BASE_LINK_FILE="$VAR_PATH/.base_path_link"
    if [[ -f "$BASE_LINK_FILE" ]]
    then
        OLD_LINK=$(cat "$BASE_LINK_FILE")
        if [[ -L "$VAR_PATH$OLD_LINK" ]]
        then
            rm "$VAR_PATH$OLD_LINK"
            # Remove the intermediate directories created for nested paths
            OLD_PARENT=$(dirname "$OLD_LINK")
            while [[ "$OLD_PARENT" != "/" ]]
            do
                rmdir "$VAR_PATH$OLD_PARENT" 2>/dev/null || break
                OLD_PARENT=$(dirname "$OLD_PARENT")
            done
        fi
        rm "$BASE_LINK_FILE"
    fi

    if [[ -n "$BASE_PATH" ]]
    then
        if [[ -e "$VAR_PATH$BASE_PATH" ]]
        then
            echo "CLIENT_BASE_PATH '$BASE_PATH' conflicts with an existing file of the app"
            exit 1
        fi
        echo "Serving the app under '$BASE_PATH'"
        # Prefix the absolute asset URLs (scripts, styles, icons, manifest)
        sed -i -E "s#(src|href)=\"/#\1=\"$BASE_PATH/#g" "$VAR_PATH/index.html"

        # Serve the files both with and without the prefix, so the reverse
        # proxy may or may not strip it: $BASE_PATH links back to the root
        BASE_PARENT=$(dirname "$BASE_PATH")
        mkdir -p "$VAR_PATH$BASE_PARENT"
        RELATIVE_ROOT="."
        while [[ "$BASE_PARENT" != "/" ]]
        do
            RELATIVE_ROOT="$RELATIVE_ROOT/.."
            BASE_PARENT=$(dirname "$BASE_PARENT")
        done
        ln -s "$RELATIVE_ROOT" "$VAR_PATH$BASE_PATH"
        echo "$BASE_PATH" > "$BASE_LINK_FILE"
    fi
fi

# Version variables.js with its hash so browsers don't keep a stale API_ENDPOINT
# (regex instead of a placeholder so it is updated on every container start)
VAR_HASH=$(sha256sum "$VAR_PATH/variables.js" | cut -c1-16)
sed -i "s#variables.js?v=[^\"]*\"#variables.js?v=$VAR_HASH\"#g" "$VAR_PATH/index.html"

# Editing meta image urls
sed -i "s;image\" content=\"\(.[^\"]*\);image\" content=\"$API_ENDPOINT/static/your_spotify_1200.png;g" "$VAR_PATH/index.html"

# Restricting connect-src to API_ENDPOINT with a trailing /, or to * if hostname has an _
CSP_CONNECT_SRC=$API_ENDPOINT
if [[ "$CSP_CONNECT_SRC" == *_*.*.* ]]
then
    echo "It seems that your subdomain has an underscore in it, falling back to less strict CSP"
    CSP_CONNECT_SRC="*"
elif ! echo "$CSP_CONNECT_SRC" | grep -q "/$"
then
    CSP_CONNECT_SRC="$CSP_CONNECT_SRC/"
fi

sed -i "s#connect-src \(.*\);#connect-src 'self' $CSP_CONNECT_SRC;#g" "$VAR_PATH/index.html"

# Handling frame-ancestors preferences
SERVE_CONFIG_PATH="/app/apps/client/scripts/run/serve.json"

if [[ -z "$FRAME_ANCESTORS" ]]
then
    FRAME_ANCESTORS="'none'"
elif [[ "$FRAME_ANCESTORS" == "i-want-a-security-vulnerability-and-want-to-allow-all-frame-ancestors" ]]
then
    FRAME_ANCESTORS="*"
else
    FRAME_ANCESTORS=${FRAME_ANCESTORS//,/ }
fi

sed -i "s#frame-ancestors \(.*\);#frame-ancestors $FRAME_ANCESTORS;#g" "$SERVE_CONFIG_PATH"
