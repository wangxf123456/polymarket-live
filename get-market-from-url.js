const axios = require('axios');

async function getMarketFromURL() {
    // Use the URL pattern you mentioned
    const baseUrl = 'https://polymarket.com/event/btc-updown-15m-';
    
    console.log('🔍 Trying BTC UP/DOWN 15m market URLs...\n');
    
    // Try some recent timestamps based on 15-minute intervals
    const now = Math.floor(Date.now() / 1000);
    
    // Try the timestamp you mentioned and some recent ones
    const timestampsToTry = [
        1767097800, // From your URL
        1767096251, // From your tid
        now,
        now - 900,   // 15 min ago
        now - 1800,  // 30 min ago
        now - 2700,  // 45 min ago
        now - 3600   // 1 hour ago
    ];
    
    for (const timestamp of timestampsToTry) {
        const url = `${baseUrl}${timestamp}`;
        
        try {
            console.log(`🌐 Trying: ${url}`);
            
            const response = await axios.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
                },
                timeout: 10000,
                validateStatus: function (status) {
                    return status === 200; // Only accept 200 status
                }
            });
            
            console.log(`✅ Found active market page! Status: ${response.status}`);
            console.log(`📍 URL: ${url}`);
            console.log(`📄 Page size: ${response.data.length} characters\n`);
            
            // Extract market data from the page
            const html = response.data;
            
            // Look for Next.js data
            const nextDataMatch = html.match(/<script[^>]*>[\s\S]*?window\.__NEXT_DATA__\s*=\s*({.*?});?[\s\S]*?<\/script>/);
            
            if (nextDataMatch) {
                try {
                    console.log('🎯 Found market data in page!');
                    const nextData = JSON.parse(nextDataMatch[1]);
                    
                    const pageProps = nextData?.props?.pageProps;
                    let market = pageProps?.markets?.[0] || pageProps?.market;
                    
                    if (market) {
                        console.log('═'.repeat(60));
                        console.log(`Question: ${market.question || 'N/A'}`);
                        console.log(`Condition ID: ${market.conditionId || market.condition_id || 'N/A'}`);
                        console.log(`Active: ${market.active || market.isActive || 'N/A'}`);
                        console.log(`Closed: ${market.closed || market.isClosed || 'N/A'}`);
                        console.log(`Accepting Orders: ${market.acceptingOrders || market.accepting_orders || 'N/A'}`);
                        
                        if (market.tokens && market.tokens.length > 0) {
                            console.log('\n💎 Tokens:');
                            market.tokens.forEach((token, i) => {
                                console.log(`${i+1}. ${token.outcome || token.name}: ${token.token_id || token.tokenId || token.id}`);
                                console.log(`   Price: $${token.price || 0}`);
                            });
                            
                            if (market.tokens.length === 2) {
                                console.log('\n⚙️ CONFIGURATION FOR .env FILE:');
                                console.log('═'.repeat(60));
                                console.log(`# BTC UP/DOWN 15m Market - ${timestamp}`);
                                console.log(`BTC_MARKET_ID=${market.conditionId || market.condition_id}`);
                                
                                const token1 = market.tokens[0];
                                const token2 = market.tokens[1];
                                
                                const upTokenId = token1.token_id || token1.tokenId || token1.id;
                                const downTokenId = token2.token_id || token2.tokenId || token2.id;
                                
                                const outcome1 = (token1.outcome || token1.name || '').toLowerCase();
                                const outcome2 = (token2.outcome || token2.name || '').toLowerCase();
                                
                                if (outcome1.includes('up') || outcome1.includes('yes') || outcome1.includes('higher')) {
                                    console.log(`UP_TOKEN_ADDRESS=${upTokenId}`);
                                    console.log(`DOWN_TOKEN_ADDRESS=${downTokenId}`);
                                } else if (outcome2.includes('up') || outcome2.includes('yes') || outcome2.includes('higher')) {
                                    console.log(`UP_TOKEN_ADDRESS=${downTokenId}`);
                                    console.log(`DOWN_TOKEN_ADDRESS=${upTokenId}`);
                                } else {
                                    console.log(`UP_TOKEN_ADDRESS=${upTokenId}    # ${token1.outcome || token1.name}`);
                                    console.log(`DOWN_TOKEN_ADDRESS=${downTokenId}  # ${token2.outcome || token2.name}`);
                                }
                                
                                console.log('');
                                console.log('# Real Data + Simulation Trading');
                                console.log('SIMULATION_MODE=true');
                                console.log('USE_REAL_MARKET_DATA=true');
                                console.log('');
                                console.log('# No private key needed for simulation');
                                console.log('PRIVATE_KEY=simulation_mode');
                                console.log('═'.repeat(60));
                                
                                return { market, timestamp, url };
                            }
                        }
                    } else {
                        console.log('❌ No market data found in page props');
                    }
                    
                } catch (parseError) {
                    console.log('❌ Failed to parse page data:', parseError.message);
                }
            } else {
                console.log('❌ No market data found on page');
                
                // Try to find any market-related patterns in HTML
                const conditionPattern = /condition[_\s]*id["\s:]+([0x\w]+)/gi;
                const tokenPattern = /token[_\s]*id["\s:]+([0x\w]+)/gi;
                
                const conditionMatches = html.match(conditionPattern);
                const tokenMatches = html.match(tokenPattern);
                
                if (conditionMatches || tokenMatches) {
                    console.log('🔍 Found some market identifiers:');
                    if (conditionMatches) {
                        console.log(`  Condition IDs: ${conditionMatches.slice(0, 3).join(', ')}`);
                    }
                    if (tokenMatches) {
                        console.log(`  Token IDs: ${tokenMatches.slice(0, 2).join(', ')}`);
                    }
                }
            }
            
        } catch (error) {
            if (error.response?.status === 404) {
                console.log(`❌ Market not found (404)`);
            } else {
                console.log(`❌ Error: ${error.message}`);
            }
        }
    }
    
    console.log('\n❌ No active BTC UP/DOWN 15m markets found');
    console.log('\n💡 Current options:');
    console.log('1. Check polymarket.com directly for active BTC markets');
    console.log('2. Use pure simulation mode for now');
    console.log('3. Wait for new 15-minute markets to be created');
    console.log('4. Manually extract data from browser dev tools');
}

getMarketFromURL();