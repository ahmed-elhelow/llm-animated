# What does the server cost each month? Prices: Microsoft's pages for Central US, in dollars, read on 2 January 2027.
# Not included: the model, storage, and the network. Change the numbers to yours.
CHATS, MESSAGES, SECONDS = 1000, 5, 10      # chats in a month, messages in a chat, seconds of work for each message
MINUTES, MEMORY = 5, 2                      # how long a chat lasts, and gigabytes of memory

def functions():                            # Azure Functions, Flex Consumption: you pay while your code works
    gb_seconds, runs = CHATS * MESSAGES * SECONDS * MEMORY, CHATS * MESSAGES
    return max(0, gb_seconds - 100_000) * 0.000026 + max(0, runs - 250_000) * 0.40 / 1_000_000

def app_service(month=13.14):               # App Service, plan B1: the same every month. P0v3 is 62.05
    return month

def foundry(wait):                          # Foundry hosted agents, 1 vCPU: each chat has its own server, and it waits
    hours = CHATS * (MINUTES + wait) / 60
    return hours * (0.0994 + MEMORY * 0.0118)

print(f"{CHATS:,} chats in a month")
print(f"   Azure Functions               ${functions():6.2f}")
print(f"   App Service, B1               ${app_service():6.2f}")
print(f"   Foundry, waits 15 minutes     ${foundry(15):6.2f}   of that, waiting: ${foundry(15) - foundry(0):.2f}")
print(f"   Foundry, waits 2 minutes      ${foundry(2):6.2f}   of that, waiting: ${foundry(2) - foundry(0):.2f}")
